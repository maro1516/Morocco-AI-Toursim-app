from rest_framework import serializers
from .models import Expense, VirtualCard, Booking, Stall, TravelPolicy, SavedItinerary, AuditLog, Profile
from django.contrib.auth.models import User

class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = Profile
        fields = ['role', 'avatar', 'favorites', 'company_id']


class SelfProfileSerializer(serializers.ModelSerializer):
    """Profile fields a user may edit on their own account. Role is read-only."""
    class Meta:
        model = Profile
        fields = ['role', 'avatar', 'favorites', 'company_id']
        read_only_fields = ['role']

class UserSerializer(serializers.ModelSerializer):
    profile = ProfileSerializer(read_only=True)
    name = serializers.CharField(source='first_name', required=False)
    
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'profile', 'name']

class ExpenseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Expense
        fields = '__all__'
        read_only_fields = ['user']

class VirtualCardSerializer(serializers.ModelSerializer):
    class Meta:
        model = VirtualCard
        fields = '__all__'
        read_only_fields = ['user']

class BookingSerializer(serializers.ModelSerializer):
    class Meta:
        model = Booking
        fields = '__all__'
        read_only_fields = ['user']

class StallSerializer(serializers.ModelSerializer):
    class Meta:
        model = Stall
        fields = '__all__'

class TravelPolicySerializer(serializers.ModelSerializer):
    class Meta:
        model = TravelPolicy
        fields = '__all__'

class SavedItinerarySerializer(serializers.ModelSerializer):
    class Meta:
        model = SavedItinerary
        fields = '__all__'
        read_only_fields = ['user']

class AuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = AuditLog
        fields = '__all__'
        read_only_fields = ['user']
