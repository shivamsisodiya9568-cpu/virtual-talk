from django.urls import path
from . import views

app_name = 'accounts'

urlpatterns = [
    path('signup/', views.signup_view, name='signup'),
    path('login/', views.login_view, name='login'),
    path('logout/', views.logout_view, name='logout'),
    path('profile/', views.profile_view, name='profile'),
    path('profile/edit/', views.profile_edit_view, name='profile_edit'),
    path('u/<str:username>/', views.profile_view, name='user_profile'),
    path('avatar/', views.avatar_customizer_view, name='avatar_customizer'),
    path('api/avatar/save/', views.api_save_avatar, name='api_save_avatar'),
    path('api/mood/update/', views.api_update_mood, name='api_update_mood'),
    path('invites/', views.invite_codes_view, name='invites'),
    path('invites/generate/', views.generate_invite_view, name='generate_invite'),
]
