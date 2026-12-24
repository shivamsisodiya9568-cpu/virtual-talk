import json
from django.contrib import messages
from django.contrib.auth import login, logout
from django.contrib.auth.decorators import login_required
from django.http import JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.utils.http import url_has_allowed_host_and_scheme
from django.views.decorators.http import require_POST
from .forms import LoginForm, ProfileEditForm, PublicSignupForm
from .models import DEFAULT_AVATAR_CONFIG, InviteCode, User


AVATAR_PRESETS = {
    'female_casual': {
        'label': 'Aria — Studio Human (Female)',
        'gender': 'female',
        'glb_model': 'michelle',
        'skin_tone': '#F1C27D',
        'hair_style': 'long_straight',
        'hair_color': '#2C222B',
        'face_style': 'warm_smile',
        'outfit_style': 'knit_sweater',
        'outfit_color': '#7657FF',
        'accessory': 'none',
    },
    'female_nordic': {
        'label': 'Elena — Minimal Nordic (Female)',
        'gender': 'female',
        'glb_model': 'michelle',
        'skin_tone': '#FFDBAC',
        'hair_style': 'bun_updo',
        'hair_color': '#B5895A',
        'face_style': 'calm_serene',
        'outfit_style': 'turtleneck',
        'outfit_color': '#438BFF',
        'accessory': 'glasses',
    },
    'male_explorer': {
        'label': 'Alex — Explorer Human (Male)',
        'gender': 'male',
        'glb_model': 'soldier',
        'skin_tone': '#C68642',
        'hair_style': 'short_wave',
        'hair_color': '#1B1418',
        'face_style': 'cheerful',
        'outfit_style': 'hoodie',
        'outfit_color': '#E8A87C',
        'accessory': 'none',
    },
}


def signup_view(request):
    if request.user.is_authenticated:
        return redirect('core:dashboard')
    optional_code = request.GET.get('code', '').strip().upper()
    if request.method == 'POST':
        form = PublicSignupForm(request.POST)
        if form.is_valid():
            user = form.save(commit=False)
            invite = None
            if optional_code:
                invite = InviteCode.objects.filter(code=optional_code).first()
                if invite and invite.is_valid():
                    user.invited_by = invite.created_by
                else:
                    invite = None
            user.is_online = True
            user.avatar_config = dict(DEFAULT_AVATAR_CONFIG)
            user.save()
            if invite:
                invite.consume(user)
            login(request, user)
            messages.success(request, f'Welcome to Virtual Talk, {user.get_display_name()}!')
            return redirect('core:dashboard')
    else:
        form = PublicSignupForm()
    return render(request, 'accounts/signup.html', {'form': form})


def login_view(request):
    if request.user.is_authenticated:
        return redirect('core:dashboard')
    if request.method == 'POST':
        form = LoginForm(request, data=request.POST)
        if form.is_valid():
            user = form.get_user()
            user.is_online = True
            user.save(update_fields=['is_online', 'last_seen'])
            login(request, user)
            next_url = request.GET.get('next', '')
            if next_url and url_has_allowed_host_and_scheme(next_url, allowed_hosts={request.get_host()}):
                return redirect(next_url)
            return redirect('core:dashboard')
    else:
        form = LoginForm()
    return render(request, 'accounts/login.html', {'form': form})


@login_required
def logout_view(request):
    User.objects.filter(pk=request.user.pk).update(is_online=False)
    logout(request)
    return redirect('core:landing')


@login_required
def add_account_view(request):
    """Log out of current session and go straight to Create Account."""
    User.objects.filter(pk=request.user.pk).update(is_online=False)
    logout(request)
    return redirect('accounts:signup')


@login_required
def switch_account_view(request):
    """Log out of current session and go straight to Login."""
    User.objects.filter(pk=request.user.pk).update(is_online=False)
    logout(request)
    return redirect('accounts:login')


@login_required
def profile_view(request, username=None):
    from friends.models import Block, Friendship, FriendRequest

    if username:
        target = get_object_or_404(User, username=username)
    else:
        target = request.user

    if target != request.user and Block.is_blocked_either_way(request.user, target):
        messages.error(request, 'This profile is not available.')
        return redirect('core:dashboard')

    is_self = target == request.user
    is_friend = False if is_self else Friendship.are_friends(request.user, target)
    pending_sent = False
    pending_received = None
    if not is_self and not is_friend:
        pending_sent = FriendRequest.objects.filter(
            sender=request.user, receiver=target, status='pending'
        ).exists()
        pending_received = FriendRequest.objects.filter(
            sender=target, receiver=request.user, status='pending'
        ).first()

    return render(request, 'accounts/profile.html', {
        'profile_user': target,
        'is_self': is_self,
        'is_friend': is_friend,
        'pending_sent': pending_sent,
        'pending_received': pending_received,
        'avatar_config': target.get_avatar_config(),
    })


@login_required
def profile_edit_view(request):
    if request.method == 'POST':
        form = ProfileEditForm(request.POST, request.FILES, instance=request.user)
        if form.is_valid():
            form.save()
            # Sync room mood atmosphere with user's mood
            if hasattr(request.user, 'virtual_room'):
                room = request.user.virtual_room
                room.atmosphere_mood = request.user.mood_status
                room.save(update_fields=['atmosphere_mood'])
            messages.success(request, 'Profile updated!')
            return redirect('accounts:profile')
    else:
        form = ProfileEditForm(instance=request.user)
    return render(request, 'accounts/profile_edit.html', {'form': form})


@login_required
def avatar_customizer_view(request):
    return render(request, 'accounts/avatar_customizer.html', {
        'avatar_config': request.user.get_avatar_config(),
        'presets': AVATAR_PRESETS,
    })


@login_required
@require_POST
def api_save_avatar(request):
    try:
        data = json.loads(request.body.decode('utf-8'))
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({'ok': False, 'error': 'Invalid JSON'}, status=400)

    allowed_keys = set(DEFAULT_AVATAR_CONFIG.keys())
    clean_cfg = request.user.get_avatar_config()
    for key in allowed_keys:
        if key in data and isinstance(data[key], str) and len(data[key]) <= 40:
            clean_cfg[key] = data[key]

    request.user.avatar_config = clean_cfg
    request.user.save(update_fields=['avatar_config'])
    return JsonResponse({'ok': True, 'avatar_config': clean_cfg})


@login_required
@require_POST
def api_update_mood(request):
    try:
        data = json.loads(request.body.decode('utf-8'))
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({'ok': False, 'error': 'Invalid JSON'}, status=400)

    mood = data.get('mood_status', '').strip()
    note = data.get('mood_note', '').strip()[:120]
    valid_moods = {c[0] for c in User.MOOD_CHOICES}
    if mood not in valid_moods:
        return JsonResponse({'ok': False, 'error': 'Invalid mood'}, status=400)

    request.user.mood_status = mood
    request.user.mood_note = note
    request.user.save(update_fields=['mood_status', 'mood_note'])
    if hasattr(request.user, 'virtual_room'):
        request.user.virtual_room.atmosphere_mood = mood
        request.user.virtual_room.save(update_fields=['atmosphere_mood'])

    return JsonResponse({'ok': True, 'mood_status': mood, 'mood_note': note})


@login_required
def invite_codes_view(request):
    invites = InviteCode.objects.filter(created_by=request.user).order_by('-created_at')
    return render(request, 'accounts/invites.html', {'invites': invites})


@login_required
@require_POST
def generate_invite_view(request):
    active_count = InviteCode.objects.filter(created_by=request.user, is_active=True).count()
    if active_count >= 10:
        messages.warning(request, 'You already have 10 active invite codes.')
    else:
        InviteCode.objects.create(
            code=InviteCode.generate_code(),
            created_by=request.user,
        )
        messages.success(request, 'New invite code generated!')
    return redirect('accounts:invites')
