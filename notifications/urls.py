from django.urls import path
from . import views

app_name = 'notifications'

urlpatterns = [
    path('', views.notifications_center_view, name='center'),
    path('read/<int:notif_id>/', views.mark_read_view, name='mark_read'),
    path('read-all/', views.mark_all_read_view, name='mark_all_read'),
]
