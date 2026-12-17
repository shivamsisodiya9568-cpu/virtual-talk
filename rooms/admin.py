from django.contrib import admin
from .models import GroupQuiz, QuizAttempt, QuizQuestion, RoomMemory, VirtualRoom

admin.site.register(VirtualRoom)
admin.site.register(RoomMemory)
admin.site.register(GroupQuiz)
admin.site.register(QuizQuestion)
admin.site.register(QuizAttempt)
