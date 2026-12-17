from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import InviteCode, User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ('username', 'display_name', 'email', 'mood_status', 'is_online', 'is_staff')
    fieldsets = UserAdmin.fieldsets + (
        ('Virtual Talk Profile', {
            'fields': ('display_name', 'bio', 'avatar_image', 'birthday', 'mood_status', 'mood_note', 'is_online', 'avatar_config', 'invited_by')
        }),
    )


@admin.register(InviteCode)
class InviteCodeAdmin(admin.ModelAdmin):
    list_display = ('code', 'created_by', 'used_by', 'is_active', 'uses_count', 'max_uses', 'created_at')
    list_filter = ('is_active',)
    search_fields = ('code', 'created_by__username')
