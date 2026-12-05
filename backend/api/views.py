import os
import json
import requests
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from django.contrib.auth import authenticate, login as django_login
from django.contrib.auth.models import User
from rest_framework.authtoken.models import Token
import google.generativeai as genai
from google.generativeai import types as genai_types
from django.conf import settings
from django.shortcuts import redirect

# Configure Gemini
genai.configure(api_key=os.getenv('GEMINI_API_KEY'))

from .ai_config import get_generative_model
from .models import Expense, VirtualCard, Booking, Stall, TravelPolicy, SavedItinerary, AuditLog, Profile
from .serializers import (
    ExpenseSerializer, VirtualCardSerializer, BookingSerializer, 
    StallSerializer, UserSerializer, ProfileSerializer, TravelPolicySerializer, 
    SavedItinerarySerializer, AuditLogSerializer, SelfProfileSerializer
)
from rest_framework import viewsets, status
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework import mixins
from .access import PublicReadPolicyWrite, roles_for, default_role

class ExpenseViewSet(viewsets.ModelViewSet):
    serializer_class = ExpenseSerializer
    permission_classes = [IsAuthenticated]
    def get_queryset(self):
        return Expense.objects.filter(user=self.request.user)
    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

class VirtualCardViewSet(viewsets.ModelViewSet):
    serializer_class = VirtualCardSerializer
    permission_classes = [IsAuthenticated]
    def get_queryset(self):
        return VirtualCard.objects.filter(user=self.request.user)
    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

class BookingViewSet(viewsets.ModelViewSet):
    serializer_class = BookingSerializer
    permission_classes = [IsAuthenticated]
    def get_queryset(self):
        return Booking.objects.filter(user=self.request.user)
    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

class StallViewSet(viewsets.ModelViewSet):
    queryset = Stall.objects.all()
    serializer_class = StallSerializer
    # MSJ-365: reads stay public, writes are limited to the roles in policy.json
    permission_classes = [PublicReadPolicyWrite]
    policy_endpoint = 'stalls'

class TravelPolicyViewSet(viewsets.ModelViewSet):
    serializer_class = TravelPolicySerializer
    permission_classes = [IsAuthenticated]
    def get_queryset(self):
        company_id = self.request.user.profile.company_id
        return TravelPolicy.objects.filter(company_id=company_id)

class SavedItineraryViewSet(viewsets.ModelViewSet):
    serializer_class = SavedItinerarySerializer
    permission_classes = [IsAuthenticated]
    def get_queryset(self):
        return SavedItinerary.objects.filter(user=self.request.user)
    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

class AuditLogViewSet(mixins.CreateModelMixin,
                      mixins.ListModelMixin,
                      mixins.RetrieveModelMixin,
                      viewsets.GenericViewSet):
    # MSJ-365: audit logs are append-only (no update, no delete)
    serializer_class = AuditLogSerializer
    permission_classes = [IsAuthenticated]
    def get_queryset(self):
        return AuditLog.objects.filter(user=self.request.user)
    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

@api_view(['POST'])
@permission_classes([AllowAny])
def login_view(request):
    username = request.data.get('username')
    password = request.data.get('password')
    user = authenticate(username=username, password=password)
    if user:
        token, _ = Token.objects.get_or_create(user=user)
        serializer = UserSerializer(user)
        # Flatten the response to match frontend User type
        user_data = serializer.data
        profile_data = user_data.pop('profile', {})
        user_data.update(profile_data)
        
        return Response({
            'token': token.key,
            'user': user_data
        })
    return Response({'error': 'Invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)

@api_view(['POST'])
@permission_classes([AllowAny])
def register_view(request):
    username = request.data.get('username')
    password = request.data.get('password')
    email = request.data.get('email')
    name = request.data.get('name', username)
    # MSJ-365: never trust a role sent by the client (privilege escalation).
    role = default_role('self_register_role')
    
    if User.objects.filter(username=username).exists():
        return Response({'error': 'Username already exists'}, status=status.HTTP_400_BAD_REQUEST)
    
    user = User.objects.create_user(username=username, password=password, email=email, first_name=name)
    Profile.objects.create(user=user, role=role)
    
    token, _ = Token.objects.get_or_create(user=user)
    serializer = UserSerializer(user)
    user_data = serializer.data
    profile_data = user_data.pop('profile', {})
    user_data.update(profile_data)
    
    return Response({
        'token': token.key, 
        'user': user_data
    })

# Google OAuth Views
@api_view(['GET'])
@permission_classes([AllowAny])
def google_auth_url(request):
    client_id = os.getenv('GOOGLE_CLIENT_ID')
    redirect_uri = request.build_absolute_uri('/api/auth/google/callback/')
    
    params = {
        'client_id': client_id,
        'redirect_uri': redirect_uri,
        'response_type': 'code',
        'scope': 'openid email profile',
        'access_type': 'offline',
        'prompt': 'consent',
    }
    
    auth_url = f"https://accounts.google.com/o/oauth2/v2/auth?{requests.compat.urlencode(params)}"
    return Response({'url': auth_url})

@api_view(['GET'])
@permission_classes([AllowAny])
def google_auth_callback(request):
    code = request.GET.get('code')
    if not code:
        return Response({'error': 'No code provided'}, status=status.HTTP_400_BAD_REQUEST)
    
    client_id = os.getenv('GOOGLE_CLIENT_ID')
    client_secret = os.getenv('GOOGLE_CLIENT_SECRET')
    redirect_uri = request.build_absolute_uri('/api/auth/google/callback/')
    
    token_url = "https://oauth2.googleapis.com/token"
    data = {
        'code': code,
        'client_id': client_id,
        'client_secret': client_secret,
        'redirect_uri': redirect_uri,
        'grant_type': 'authorization_code',
    }
    
    token_response = requests.post(token_url, data=data)
    token_data = token_response.json()
    
    if 'error' in token_data:
        return Response({'error': token_data.get('error_description', 'Failed to exchange code')}, status=status.HTTP_400_BAD_REQUEST)
    
    access_token = token_data.get('access_token')
    user_info_url = "https://www.googleapis.com/oauth2/v3/userinfo"
    user_info_response = requests.get(user_info_url, headers={'Authorization': f'Bearer {access_token}'})
    user_info = user_info_response.json()
    
    email = user_info.get('email')
    name = user_info.get('name', '')
    picture = user_info.get('picture', '')
    
    user, created = User.objects.get_or_create(email=email, defaults={'username': email})
    if created:
        user.set_unusable_password()
        user.save()
        Profile.objects.create(user=user, role=default_role('google_signup_role'), avatar=picture)
    else:
        profile, _ = Profile.objects.get_or_create(user=user)
        if picture:
            profile.avatar = picture
            profile.save()
            
    token, _ = Token.objects.get_or_create(user=user)
    
    # Return HTML that sends postMessage to opener
    return Response(f"""
        <html>
            <body>
                <script>
                    if (window.opener) {{
                        window.opener.postMessage({{ 
                            type: 'OAUTH_AUTH_SUCCESS', 
                            token: '{token.key}',
                            user: {{
                                id: '{user.id}',
                                username: '{user.username}',
                                email: '{user.email}',
                                role: '{user.profile.role}',
                                avatar: '{user.profile.avatar}',
                                name: '{user.first_name}'
                            }}
                        }}, '*');
                        window.close();
                    }} else {{
                        window.location.href = '/';
                    }}
                </script>
                <p>Authentication successful. This window should close automatically.</p>
            </body>
        </html>
    """, content_type='text/html')

@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def update_profile(request):
    user = request.user
    profile, _ = Profile.objects.get_or_create(user=user)
    
    # Update User fields if provided
    if 'name' in request.data:
        user.first_name = request.data['name']
        user.save()
    
    # Update Profile fields (role is read-only here: only the admin changes roles)
    serializer = SelfProfileSerializer(profile, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        
        # Return updated user data
        user_serializer = UserSerializer(user)
        user_data = user_serializer.data
        profile_data = user_data.pop('profile', {})
        user_data.update(profile_data)
        
        return Response(user_data)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

# AI Views
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def analyze_spending_view(request):
    expenses = request.data.get('expenses', [])
    role = request.data.get('role', 'user')
    policy = request.data.get('policy', {})
    
    model = get_generative_model('spending_analysis')
    
    prompt = ""
    if role == 'finance_manager':
        prompt = f"As a Finance Manager, analyze these business expenses for a travel company in Morocco. Expenses: {json.dumps(expenses)}. Policy: {json.dumps(policy)}. Provide: 1. Global spending summary. 2. Potential fraud or policy violations. 3. Optimization suggestions. 4. Tax summary. 5. Compliance score (0-100) and breakdown. Return JSON format with keys: summary, warnings, recommendations, taxSummary, complianceScore, complianceBreakdown."
    elif role == 'travel_manager':
        prompt = f"As a Travel Manager, review these team expenses for compliance. Expenses: {json.dumps(expenses)}. Policy: {json.dumps(policy)}. Provide: 1. Compliance score for each expense. 2. Reasons for rejection. 3. Suggestions for future bookings. 4. Overall team compliance score (0-100) and breakdown. Return JSON format with keys: summary, warnings, recommendations, complianceScore, complianceBreakdown."
    else:
        prompt = f"Analyze my personal travel expenses in Morocco. Expenses: {json.dumps(expenses)}. Provide: 1. Spending breakdown by category. 2. Tips to save money. 3. Comparison with typical budgets. 4. Personal budget adherence score (0-100). Return JSON format with keys: summary, recommendations, budgetAdherenceScore, breakdown."
    
    try:
        response = model.generate_content(prompt, generation_config={"response_mime_type": "application/json"})
        result = json.loads(response.text)
        
        AuditLog.objects.create(
            user=request.user,
            action='SPENDING_ANALYSIS',
            details=f"Analyzed {len(expenses)} expenses for role {role}",
            status='success'
        )
        
        return Response(result)
    except Exception as e:
        AuditLog.objects.create(
            user=request.user,
            action='SPENDING_ANALYSIS',
            details=f"Failed analysis: {str(e)}",
            status='failure'
        )
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def parse_receipt_view(request):
    image_url = request.data.get('imageUrl')
    if not image_url:
        return Response({'error': 'No image URL provided'}, status=status.HTTP_400_BAD_REQUEST)
    
    model = get_generative_model('receipt_parser')
    prompt = "Extract the following from this receipt: Merchant Name, Date, Total Amount, Currency, Tax Amount, and Category. Return JSON."
    
    try:
        # In a real scenario, we might need to fetch the image and pass it as bytes
        # For now, we'll assume the model can handle the URL or we'll fetch it
        img_response = requests.get(image_url)
        img_data = img_response.content
        
        response = model.generate_content([prompt, {"mime_type": "image/jpeg", "data": img_data}])
        return Response(json.loads(response.text))
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def optimize_route_view(request):
    cities = request.data.get('cities', [])
    model = get_generative_model('route_optimizer')
    
    prompt = f"You are a Moroccan travel logistics expert. Optimize this tour: {json.dumps(cities)}. Return ONLY a JSON array of city IDs in optimized order."
    
    try:
        response = model.generate_content(prompt, generation_config={"response_mime_type": "application/json"})
        result = json.loads(response.text)
        
        AuditLog.objects.create(
            user=request.user,
            action='ROUTE_OPTIMIZATION',
            details=f"Optimized route for {len(cities)} cities",
            status='success'
        )
        
        return Response(result)
    except Exception as e:
        AuditLog.objects.create(
            user=request.user,
            action='ROUTE_OPTIMIZATION',
            details=f"Failed optimization: {str(e)}",
            status='failure'
        )
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def city_insights_view(request):
    city_name = request.data.get('cityName')
    lat = request.data.get('lat')
    lng = request.data.get('lng')
    
    model = get_generative_model('city_insights')
    prompt = f"What are some highly-rated local attractions or restaurants near {city_name}?"
    
    try:
        # Using tools in backend requires correct setup
        response = model.generate_content(
            prompt,
            tools=[{"google_maps": {}}],
            tool_config={"retrieval_config": {"lat_lng": {"latitude": lat, "longitude": lng}}}
        )
        
        AuditLog.objects.create(
            user=request.user,
            action='CITY_INSIGHTS',
            details=f"Fetched insights for {city_name}",
            status='success'
        )
        
        return Response({'insights': response.text})
    except Exception as e:
        AuditLog.objects.create(
            user=request.user,
            action='CITY_INSIGHTS',
            details=f"Failed insights for {city_name}: {str(e)}",
            status='failure'
        )
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([AllowAny])
def fetch_city_places_view(request):
    city_name = request.data.get('cityName')
    model = get_generative_model('city_places')
    prompt = f"Find the best places to visit and top-rated hotels in {city_name}, Morocco. Include a mix of Activities, Hotels, and Restaurants. Return JSON array of objects with keys: name, description, price, category (Activity, Hotel, Restaurant), image."
    
    try:
        response = model.generate_content(prompt, generation_config={"response_mime_type": "application/json"})
        return Response(json.loads(response.text))
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([AllowAny])
def fetch_city_details_view(request):
    city_name = request.data.get('cityName')
    model = get_generative_model('city_details')
    prompt = f"Provide detailed information about the city of {city_name}, Morocco. Include: description, 5 key highlights, 3-5 tags, budget level ($, $$, or $$$). Return JSON."
    
    try:
        response = model.generate_content(prompt, generation_config={"response_mime_type": "application/json"})
        return Response(json.loads(response.text))
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def dashboard_stats(request):
    user = request.user
    expenses = Expense.objects.filter(user=user)
    bookings = Booking.objects.filter(user=user)
    
    total_spend = sum(e.amount for e in expenses)
    active_bookings = bookings.filter(status='confirmed').count()
    
    # Calculate compliance score
    total_expenses = expenses.count()
    compliant_expenses = expenses.filter(is_compliant=True).count()
    compliance_score = (compliant_expenses / total_expenses * 100) if total_expenses > 0 else 100
    
    return Response({
        'totalSpend': float(total_spend),
        'activeBookings': active_bookings,
        'complianceScore': round(compliance_score, 1),
        'loyaltyPoints': 2450 # Mock for now
    })

@api_view(['POST'])
@permission_classes([roles_for('db/populate')])
def populate_db(request):
    # Create some stalls
    stalls_data = [
        {
            "name": "Bazaar of Marrakech",
            "owner": "Ahmed Al-Fassi",
            "category": "Handicrafts",
            "description": "Authentic Moroccan lanterns and carpets.",
            "image": "https://picsum.photos/seed/bazaar/600/400",
            "products": ["Lantern", "Carpet", "Tea Set"],
            "rating": 4.8,
            "location": "Medina, Marrakech"
        },
        {
            "name": "Fes Leather Tannery",
            "owner": "Karim Bennani",
            "category": "Leather",
            "description": "High-quality leather bags and jackets.",
            "image": "https://picsum.photos/seed/leather/600/400",
            "products": ["Bag", "Jacket", "Belt"],
            "rating": 4.5,
            "location": "Chouara, Fes"
        }
    ]
    for data in stalls_data:
        Stall.objects.get_or_create(name=data['name'], defaults=data)
    
    # Create a default travel policy
    TravelPolicy.objects.get_or_create(
        company_id='default',
        defaults={
            'max_hotel_price_per_night': 250.00,
            'max_flight_price': 800.00,
            'allowed_categories': ['Hotel', 'Restaurant', 'Transport', 'Flight']
        }
    )
    
    return Response({'status': 'Database populated with initial data'})

@api_view(['POST'])
@permission_classes([AllowAny])
def search_cities_view(request):
    query = request.data.get('query')
    model = get_generative_model('city_search')
    prompt = f"Find 3-5 cities in Morocco that match the search query: \"{query}\". For each city, provide: name, description, category, image URL, coordinates (lat, lng). Return JSON array."
    
    try:
        response = model.generate_content(prompt, generation_config={"response_mime_type": "application/json"})
        return Response(json.loads(response.text))
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
