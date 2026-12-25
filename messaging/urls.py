from django.urls import path
from . import views

app_name = 'messaging'

urlpatterns = [
    path('', views.inbox_view, name='inbox'),
    path('<str:username>/', views.inbox_view, name='chat'),
    path('<str:username>/history/', views.message_history_view, name='history'),
    path('<str:username>/send/', views.send_message_http_view, name='send_http'),
    path('room-note/<int:room_id>/', views.leave_room_note_view, name='leave_room_note'),
]
