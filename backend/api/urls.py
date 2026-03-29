from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register(r'expenses', views.ExpenseViewSet, basename='expense')
router.register(r'cards', views.VirtualCardViewSet, basename='card')
router.register(r'bookings', views.BookingViewSet, basename='booking')
router.register(r'stalls', views.StallViewSet, basename='stall')
router.register(r'policies', views.TravelPolicyViewSet, basename='policy')
router.register(r'itineraries', views.SavedItineraryViewSet, basename='itinerary')
router.register(r'audit-logs', views.AuditLogViewSet, basename='audit-log')

urlpatterns = [
    path('', include(router.urls)),
    path('auth/login/', views.login_view, name='login'),
    path('auth/register/', views.register_view, name='register'),
    path('auth/google/url/', views.google_auth_url, name='google_auth_url'),
    path('auth/google/callback/', views.google_auth_callback, name='google_auth_callback'),
    path('auth/profile/', views.update_profile, name='update_profile'),
    path('ai/analyze-spending/', views.analyze_spending_view, name='analyze_spending'),
    path('ai/parse-receipt/', views.parse_receipt_view, name='parse_receipt'),
    path('ai/optimize-route/', views.optimize_route_view, name='optimize_route'),
    path('ai/city-insights/', views.city_insights_view, name='city_insights'),
    path('ai/city-places/', views.fetch_city_places_view, name='city_places'),
    path('ai/city-details/', views.fetch_city_details_view, name='city_details'),
    path('ai/search-cities/', views.search_cities_view, name='search_cities'),
    path('db/populate/', views.populate_db, name='populate_db'),
    path('dashboard/stats/', views.dashboard_stats, name='dashboard_stats'),
]
