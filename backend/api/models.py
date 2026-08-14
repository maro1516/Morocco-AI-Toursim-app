from django.db import models
from django.contrib.auth.models import User

class Profile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    role = models.CharField(max_length=50, default='user')
    avatar = models.URLField(blank=True, null=True)
    favorites = models.JSONField(default=list, blank=True)
    company_id = models.CharField(max_length=100, blank=True, null=True)

    def __str__(self):
        return f"{self.user.username}'s profile"

class Expense(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='expenses')
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=10, default='MAD')
    category = models.CharField(max_length=100, db_index=True)
    merchant = models.CharField(max_length=200, default='Unknown')
    date = models.DateField(db_index=True)
    status = models.CharField(max_length=20, default='pending', db_index=True)
    is_compliant = models.BooleanField(default=True, db_index=True)
    receipt_url = models.URLField(blank=True, null=True)
    tax_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)

    class Meta:
        indexes = [
            models.Index(fields=['user', 'date']),
            models.Index(fields=['category', 'date']),
            models.Index(fields=['is_compliant', 'amount']),
        ]

class VirtualCard(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='cards')
    last_four = models.CharField(max_length=4)
    expiry = models.CharField(max_length=5)
    limit = models.DecimalField(max_digits=10, decimal_places=2)
    spent = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    status = models.CharField(max_length=20, default='active')

    class Meta:
        indexes = [
            models.Index(fields=['user', 'status']),
        ]

class Booking(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='bookings')
    type = models.CharField(max_length=50, db_index=True) # 'hotel', 'activity', 'bazaar'
    item_name = models.CharField(max_length=200)
    date = models.DateTimeField(db_index=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=20, default='pending', db_index=True)
    customer_name = models.CharField(max_length=200)

    class Meta:
        indexes = [
            models.Index(fields=['user', 'status']),
            models.Index(fields=['type', 'status']),
        ]

class Stall(models.Model):
    name = models.CharField(max_length=200)
    owner = models.CharField(max_length=200)
    category = models.CharField(max_length=100, db_index=True)
    description = models.TextField()
    image = models.URLField()
    products = models.JSONField(default=list) # List of products
    rating = models.FloatField(default=0.0, db_index=True)
    location = models.CharField(max_length=200, blank=True, null=True)

class TravelPolicy(models.Model):
    company_id = models.CharField(max_length=100, db_index=True)
    max_hotel_price_per_night = models.DecimalField(max_digits=10, decimal_places=2)
    max_flight_price = models.DecimalField(max_digits=10, decimal_places=2)
    allowed_categories = models.JSONField(default=list)

class SavedItinerary(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='itineraries')
    title = models.CharField(max_length=200)
    summary = models.TextField()
    itinerary_data = models.JSONField() # The full itinerary items
    cultural_advice = models.JSONField(default=list)
    style = models.CharField(max_length=50)
    is_business_trip = models.BooleanField(default=False, db_index=True)
    business_hours = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        indexes = [
            models.Index(fields=['user', 'created_at']),
        ]

class AuditLog(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='audit_logs')
    action = models.CharField(max_length=200, db_index=True)
    details = models.TextField()
    status = models.CharField(max_length=20, db_index=True)
    timestamp = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        indexes = [
            models.Index(fields=['user', 'timestamp']),
            models.Index(fields=['action', 'status']),
        ]
