import re
from django import forms
from django.contrib.auth.forms import AuthenticationForm, UserCreationForm
from .models import InviteCode, User


class PublicSignupForm(UserCreationForm):
    display_name = forms.CharField(
        max_length=60,
        required=False,
        widget=forms.TextInput(attrs={'placeholder': 'How friends know you', 'class': 'vt-input'}),
    )
    email = forms.EmailField(
        required=True,
        widget=forms.EmailInput(attrs={'placeholder': 'you@example.com', 'class': 'vt-input'}),
    )

    class Meta:
        model = User
        fields = ('username', 'display_name', 'email')

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields['username'].widget.attrs.update({
            'placeholder': 'unique_username',
            'class': 'vt-input',
        })
        self.fields['password1'].widget.attrs.update({
            'placeholder': 'Create a strong password',
            'class': 'vt-input',
        })
        self.fields['password2'].widget.attrs.update({
            'placeholder': 'Confirm password',
            'class': 'vt-input',
        })

    def clean_username(self):
        username = self.cleaned_data['username'].strip().lower()
        if not re.match(r'^[a-z0-9_]{3,24}$', username):
            raise forms.ValidationError(
                'Username must be 3-24 characters using lowercase letters, numbers, or underscores.'
            )
        if User.objects.filter(username__iexact=username).exists():
            raise forms.ValidationError('That username is already taken.')
        return username


class InviteSignupForm(PublicSignupForm):
    """Legacy invite-optional signup form preserved for backwards compatibility."""
    invite_code = forms.CharField(
        max_length=24,
        required=False,
        widget=forms.TextInput(attrs={
            'placeholder': 'VT-XXXXXX-XXXX (optional)',
            'autocomplete': 'off',
            'class': 'vt-input',
        }),
    )

    def clean_invite_code(self):
        raw = self.cleaned_data.get('invite_code', '').strip().upper()
        if not raw:
            self._invite_obj = None
            return ''
        try:
            invite = InviteCode.objects.get(code=raw)
        except InviteCode.DoesNotExist:
            raise forms.ValidationError('Invalid invite code. Please check and try again.')
        if not invite.is_valid():
            raise forms.ValidationError('This invite code has expired or reached its usage limit.')
        self._invite_obj = invite
        return raw


class LoginForm(AuthenticationForm):
    username = forms.CharField(
        widget=forms.TextInput(attrs={'placeholder': 'Username', 'class': 'vt-input'})
    )
    password = forms.CharField(
        widget=forms.PasswordInput(attrs={'placeholder': 'Password', 'class': 'vt-input'})
    )


class ProfileEditForm(forms.ModelForm):
    birthday = forms.DateField(
        required=False,
        widget=forms.DateInput(attrs={'type': 'date', 'class': 'vt-input'}),
    )

    class Meta:
        model = User
        fields = (
            'display_name',
            'bio',
            'avatar_image',
            'birthday',
            'mood_status',
            'mood_note',
            'silent_hangout_default',
        )
        widgets = {
            'display_name': forms.TextInput(attrs={'class': 'vt-input', 'placeholder': 'Display Name'}),
            'bio': forms.Textarea(attrs={'class': 'vt-input', 'rows': 3, 'placeholder': 'Tell friends a little about yourself...'}),
            'mood_status': forms.Select(attrs={'class': 'vt-input'}),
            'mood_note': forms.TextInput(attrs={'class': 'vt-input', 'placeholder': 'e.g. Listening to lo-fi & reading'}),
        }
