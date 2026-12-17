from django.urls import path
from . import views

app_name = 'rooms'

urlpatterns = [
    path('my-room/', views.my_room_view, name='my_room'),
    path('visit/<str:username>/', views.visit_room_view, name='visit'),
    path('secret/<str:username>/', views.secret_room_view, name='secret'),
    path('api/save-config/', views.api_save_room_config, name='api_save_config'),
    path('<int:room_id>/memories/add/', views.add_memory_view, name='add_memory'),
    path('<int:room_id>/quiz/create/', views.create_quiz_view, name='create_quiz'),
    path('quiz/<int:quiz_id>/submit/', views.submit_quiz_view, name='submit_quiz'),
]
