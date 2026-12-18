import json
from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.http import JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_POST
from accounts.models import User
from friends.models import Friendship
from messaging.models import RoomNote
from notifications.services import create_notification
from .models import GroupQuiz, QuizAttempt, QuizQuestion, RoomMemory, VirtualRoom


@login_required
def my_room_view(request):
    room, _ = VirtualRoom.objects.get_or_create(
        owner=request.user,
        defaults={'title': f"{request.user.get_display_name()}'s Cozy Room"},
    )
    return _render_room(request, room)


@login_required
def visit_room_view(request, username):
    owner = get_object_or_404(User, username=username)
    room, _ = VirtualRoom.objects.get_or_create(
        owner=owner,
        defaults={'title': f"{owner.get_display_name()}'s Cozy Room"},
    )
    if not room.can_user_enter(request.user):
        return render(request, 'rooms/access_denied.html', {'owner': owner}, status=403)

    if request.user != owner:
        create_notification(
            recipient=owner,
            actor=request.user,
            notif_type='room_entry',
            title=f'{request.user.get_display_name()} entered your room',
            body='Say hello or join them in your 3D space!',
            link='/rooms/my-room/',
        )
    return _render_room(request, room)


def _render_room(request, room):
    is_owner = request.user.id == room.owner_id
    if is_owner:
        room.notes.filter(is_read_by_owner=False).update(is_read_by_owner=True)

    notes = room.notes.select_related('author')[:30]
    room_chat_messages = list(room.chat_messages.select_related('sender').order_by('-created_at')[:40])
    room_chat_messages.reverse()
    memories = room.memories.select_related('uploaded_by')[:12]
    quizzes = room.quizzes.prefetch_related('questions', 'attempts__user')[:6]
    friends = Friendship.friends_of(request.user)

    return render(request, 'rooms/room_view.html', {
        'room': room,
        'is_owner': is_owner,
        'furniture_json': json.dumps(room.get_furniture()),
        'drawing_json': json.dumps(room.drawing_data or []),
        'my_avatar_json': json.dumps(request.user.get_avatar_config()),
        'notes': notes,
        'room_chat_messages': room_chat_messages,
        'memories': memories,
        'quizzes': quizzes,
        'friends': friends,
        'themes': VirtualRoom.THEME_CHOICES,
        'moods': User.MOOD_CHOICES,
        'is_owner_birthday': room.owner.is_birthday_today(),
    })


@login_required
@require_POST
def api_save_room_config(request):
    room = get_object_or_404(VirtualRoom, owner=request.user)
    try:
        data = json.loads(request.body.decode('utf-8'))
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({'ok': False, 'error': 'Invalid JSON'}, status=400)

    if 'title' in data:
        title = str(data['title']).strip()[:80]
        if title:
            room.title = title
    if 'theme' in data:
        valid_themes = {c[0] for c in VirtualRoom.THEME_CHOICES}
        if data['theme'] in valid_themes:
            room.theme = data['theme']
    if 'atmosphere_mood' in data:
        valid_moods = {c[0] for c in User.MOOD_CHOICES}
        if data['atmosphere_mood'] in valid_moods:
            room.atmosphere_mood = data['atmosphere_mood']
            request.user.mood_status = data['atmosphere_mood']
            request.user.save(update_fields=['mood_status'])
    if 'furniture_layout' in data and isinstance(data['furniture_layout'], list):
        clean_items = []
        for item in data['furniture_layout'][:24]:
            if isinstance(item, dict) and 'type' in item:
                clean_items.append({
                    'id': str(item.get('id', ''))[:32],
                    'type': str(item.get('type', 'plant'))[:24],
                    'x': max(-4.4, min(4.4, float(item.get('x', 0)))),
                    'z': max(-4.0, min(4.0, float(item.get('z', 0)))),
                    'rot': float(item.get('rot', 0)),
                    'color': str(item.get('color', '#6657E8'))[:16],
                })
        room.furniture_layout = clean_items
    if 'is_secret_enabled' in data:
        room.is_secret_enabled = bool(data['is_secret_enabled'])
    if 'secret_room_name' in data:
        room.secret_room_name = str(data['secret_room_name']).strip()[:80] or 'The Secret Attic'
    if 'secret_passcode' in data:
        room.secret_passcode = str(data['secret_passcode']).strip()[:24]

    room.save()
    return JsonResponse({'ok': True})


@login_required
def secret_room_view(request, username):
    owner = get_object_or_404(User, username=username)
    room = get_object_or_404(VirtualRoom, owner=owner)
    if not room.can_user_enter(request.user):
        return render(request, 'rooms/access_denied.html', {'owner': owner}, status=403)
    if not room.is_secret_enabled and request.user != owner:
        messages.info(request, 'This user has not opened a secret room yet.')
        return redirect('rooms:visit', username=owner.username)

    unlocked = request.user == owner or not room.secret_passcode
    error = None
    if request.method == 'POST' and not unlocked:
        code = request.POST.get('passcode', '').strip()
        if code == room.secret_passcode:
            unlocked = True
        else:
            error = 'Incorrect secret passcode.'

    return render(request, 'rooms/secret_room.html', {
        'room': room,
        'owner': owner,
        'unlocked': unlocked,
        'error': error,
        'is_owner': request.user == owner,
    })


@login_required
@require_POST
def add_memory_view(request, room_id):
    room = get_object_or_404(VirtualRoom, id=room_id)
    if not room.can_user_enter(request.user):
        return redirect('core:dashboard')
    title = request.POST.get('title', '').strip()[:80]
    caption = request.POST.get('caption', '').strip()[:300]
    image = request.FILES.get('image')
    if title:
        RoomMemory.objects.create(
            room=room,
            uploaded_by=request.user,
            title=title,
            caption=caption,
            image=image,
        )
        messages.success(request, 'Memory added to the gallery!')
    return redirect('rooms:visit', username=room.owner.username)


@login_required
@require_POST
def create_quiz_view(request, room_id):
    room = get_object_or_404(VirtualRoom, id=room_id)
    if not room.can_user_enter(request.user):
        return redirect('core:dashboard')
    title = request.POST.get('title', '').strip()[:100]
    prompt = request.POST.get('prompt', '').strip()[:240]
    opt_a = request.POST.get('option_a', '').strip()[:100]
    opt_b = request.POST.get('option_b', '').strip()[:100]
    opt_c = request.POST.get('option_c', '').strip()[:100]
    correct = request.POST.get('correct_option', 'A')
    if title and prompt and opt_a and opt_b and opt_c:
        quiz = GroupQuiz.objects.create(room=room, creator=request.user, title=title)
        QuizQuestion.objects.create(
            quiz=quiz,
            prompt=prompt,
            option_a=opt_a,
            option_b=opt_b,
            option_c=opt_c,
            correct_option=correct if correct in ('A', 'B', 'C') else 'A',
        )
        messages.success(request, 'Group quiz created!')
    return redirect('rooms:visit', username=room.owner.username)


@login_required
@require_POST
def submit_quiz_view(request, quiz_id):
    quiz = get_object_or_404(GroupQuiz, id=quiz_id)
    if not quiz.room.can_user_enter(request.user):
        return redirect('core:dashboard')
    questions = quiz.questions.all()
    score = 0
    for q in questions:
        ans = request.POST.get(f'q_{q.id}', '')
        if ans == q.correct_option:
            score += 1
    QuizAttempt.objects.create(
        quiz=quiz,
        user=request.user,
        score=score,
        total=questions.count(),
    )
    messages.success(request, f'Quiz completed! You scored {score}/{questions.count()}.')
    return redirect('rooms:visit', username=quiz.room.owner.username)
