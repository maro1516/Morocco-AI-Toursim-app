from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register(r'expenses', views.ExpenseViewSet, basename='expense')
router.register(r'cards', views.VirtualCardViewSet, basename='card')
router.register(r'bookings', views.BookingViewSet, basename='booking')
router.register(r'stalls', views.StallViewSet, basename='stall')

urlpatterns = [
    path('', include(router.urls)),
    path('auth/login', views.login_view, name='login'),
    path('auth/register', views.register_view, name='register'),
]
