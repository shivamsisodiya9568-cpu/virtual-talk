from django.urls import path
from . import views

app_name = 'friends'

urlpatterns = [
    path('', views.friends_list_view, name='list'),
    path('request/<str:username>/', views.send_friend_request_view, name='send_request'),
    path('accept/<int:request_id>/', views.accept_friend_request_view, name='accept_request'),
    path('reject/<int:request_id>/', views.reject_friend_request_view, name='reject_request'),
    path('remove/<str:username>/', views.remove_friend_view, name='remove_friend'),
    path('block/<str:username>/', views.block_user_view, name='block_user'),
    path('unblock/<str:username>/', views.unblock_user_view, name='unblock_user'),
    path('report/<str:username>/', views.report_user_view, name='report_user'),
]
