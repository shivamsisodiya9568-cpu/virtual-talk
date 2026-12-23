from django.urls import path
from . import views

app_name = 'notifications'

urlpatterns = [
    path('', views.notifications_center_view, name='center'),
    path('read/<int:notif_id>/', views.mark_read_view, name='mark_read'),
    path('read-all/', views.mark_all_read_view, name='mark_all_read'),
    path('push/subscribe/', views.push_subscribe_view, name='push_subscribe'),
    path('push/unsubscribe/', views.push_unsubscribe_view, name='push_unsubscribe'),
    path('push/vapid-key/', views.push_vapid_key_view, name='push_vapid_key'),
]
