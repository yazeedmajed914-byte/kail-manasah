const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

const DEFAULT_GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname)));

// قاعدة بيانات في الذاكرة (مدرسة كيوب محفوظة دون إظهار رمزها في الواجهة)
const schools = {
  '21222': {
    code: '21222',
    name: 'مدرسة كيوب',
    adminName: 'الإدارة العامة',
    createdAt: new Date().toISOString(),
    assignments: [
      {
        id: 'asg-1',
        title: 'واجب الرياضيات: المعادلات الخطية',
        subject: 'الرياضيات',
        dueDate: '2026-12-25',
        description: 'أجب عن الأسئلة التالية بدقة.',
        questions: [
          'حل المعادلة: 2x + 6 = 14',
          'ما ميل المستقيم المار بالنقطتين (0, 0) و (2, 4)؟'
        ],
        submissions: []
      }
    ],
    quizzes: [
      {
        id: 'qz-1',
        title: 'اختبار قصير: أساسيات البرمجة',
        subject: 'الحاسب الآلي',
        durationMinutes: 2,
        questions: [
          {
            q: 'أي لغة تُستخدم عادةً لتنسيق صفحات الويب؟',
            options: ['CSS', 'SQL', 'Python', 'C++'],
            answer: 0
          },
          {
            q: 'ما هو الرمز المستخدم لتعليق سطر واحد في JavaScript؟',
            options: ['#', '//', '<!--', '--'],
            answer: 1
          }
        ]
      }
    ],
    discussions: [
      {
        id: 'disc-1',
        title: 'أفضل طرق المذاكرة قبل الاختبارات',
        author: 'الإدارة العامة',
        role: 'مدير',
        createdAt: 'منذ ساعة',
        messages: [
          {
            sender: 'الإدارة العامة',
            role: 'مدير',
            text: 'أهلاً بكم في غرف النقاش الخاصة بالمدرسة!',
            time: '08:00 م'
          }
        ]
      }
    ]
  }
};

function generateSchoolCode() {
  let code;
  do {
    code = String(Math.floor(10000 + Math.random() * 90000));
  } while (schools[code]);
  return code;
}

app.post('/api/login', (req, res) => {
  const { schoolCode, name, role } = req.body;
  const code = String(schoolCode || '').trim();
  const school = schools[code];

  if (!school) {
    return res.status(404).json({ error: 'رمز المدرسة غير صحيح.' });
  }

  res.json({
    school: { code: school.code, name: school.name },
    user: {
      name: (name || 'مستخدم').trim(),
      role: role || 'طالب'
    }
  });
});

app.post('/api/schools/create', (req, res) => {
  const { schoolName, adminName } = req.body;
  if (!schoolName || !adminName) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المدرسة واسم المدير.' });
  }

  const code = generateSchoolCode();
  schools[code] = {
    code,
    name: schoolName.trim(),
    adminName: adminName.trim(),
    createdAt: new Date().toISOString(),
    assignments: [],
    quizzes: [],
    discussions: [
      {
        id: 'disc-' + Date.now(),
        title: 'الترحيب بأعضاء ' + schoolName.trim(),
        author: adminName.trim(),
        role: 'مدير',
        createdAt: 'الآن',
        messages: [
          {
            sender: adminName.trim(),
            role: 'مدير',
            text: `مرحباً بالجميع في ${schoolName.trim()}! رمز المدرسة هو ${code}.`,
            time: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })
          }
        ]
      }
    ]
  };

  res.json({
    school: { code, name: schools[code].name },
    user: { name: adminName.trim(), role: 'مدير' }
  });
});

app.get('/api/school/:code', (req, res) => {
  const school = schools[req.params.code];
  if (!school) return res.status(404).json({ error: 'المدرسة غير موجودة' });
  res.json(school);
});

// إضافة واجب بعدة أسئلة
app.post('/api/school/:code/assignments', (req, res) => {
  const school = schools[req.params.code];
  if (!school) return res.status(404).json({ error: 'المدرسة غير موجودة' });

  const { title, subject, dueDate, description, questions } = req.body;
  const cleanQuestions = Array.isArray(questions)
    ? questions.map(q => String(q || '').trim()).filter(Boolean)
    : [];

  const item = {
    id: 'asg-' + Date.now(),
    title,
    subject,
    dueDate,
    description,
    questions: cleanQuestions.length ? cleanQuestions : ['أجب عن الواجب المطلوب.'],
    submissions: []
  };
  school.assignments.unshift(item);
  res.json(item);
});

// تسليم واجب بإجابات متعددة
app.post('/api/school/:code/assignments/:id/submit', (req, res) => {
  const school = schools[req.params.code];
  if (!school) return res.status(404).json({ error: 'المدرسة غير موجودة' });

  const asg = school.assignments.find(a => a.id === req.params.id);
  if (!asg) return res.status(404).json({ error: 'الواجب غير موجود' });

  const { studentName, answers } = req.body;
  asg.submissions.push({
    studentName,
    answers: Array.isArray(answers) ? answers : [String(answers || '')],
    submittedAt: new Date().toLocaleString('ar-SA')
  });
  res.json({ ok: true, assignment: asg });
});

// إضافة اختبار بمدة زمنية محددة
app.post('/api/school/:code/quizzes', (req, res) => {
  const school = schools[req.params.code];
  if (!school) return res.status(404).json({ error: 'المدرسة غير موجودة' });

  const { title, subject, durationMinutes, questions } = req.body;
  const quiz = {
    id: 'qz-' + Date.now(),
    title,
    subject,
    durationMinutes: Math.max(1, Number(durationMinutes) || 10),
    questions: Array.isArray(questions) && questions.length ? questions : []
  };
  school.quizzes.unshift(quiz);
  res.json(quiz);
});

app.post('/api/school/:code/discussions', (req, res) => {
  const school = schools[req.params.code];
  if (!school) return res.status(404).json({ error: 'المدرسة غير موجودة' });

  const { title, author, role, firstMessage } = req.body;
  const disc = {
    id: 'disc-' + Date.now(),
    title,
    author,
    role,
    createdAt: 'الآن',
    messages: firstMessage
      ? [{
          sender: author,
          role,
          text: firstMessage,
          time: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })
        }]
      : []
  };
  school.discussions.unshift(disc);
  res.json(disc);
});

app.post('/api/school/:code/discussions/:id/messages', (req, res) => {
  const school = schools[req.params.code];
  if (!school) return res.status(404).json({ error: 'المدرسة غير موجودة' });

  const disc = school.discussions.find(d => d.id === req.params.id);
  if (!disc) return res.status(404).json({ error: 'الغرفة غير موجودة' });

  const { sender, role, text } = req.body;
  const msg = {
    sender,
    role,
    text,
    time: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })
  };
  disc.messages.push(msg);
  res.json(msg);
});

// كايل AI عبر Gemini API مع دعم مفتاح المستخدم
app.post('/api/kyle-ai', async (req, res) => {
  const { message, history = [], schoolName = 'المنصة التعليمية', apiKey } = req.body;
  const keyToUse = String(apiKey || DEFAULT_GEMINI_API_KEY || '').trim();

  if (!keyToUse) {
    return res.status(400).json({ error: 'حط مفتاح جيميناي أولاً لاستخدام كايل AI.' });
  }

  if (!message || !message.trim()) {
    return res.status(400).json({ error: 'الرسالة فارغة.' });
  }

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(keyToUse)}`;

    const contents = [
      ...history.slice(-8).map(h => ({
        role: h.role === 'user' ? 'user' : 'model',
        parts: [{ text: h.text }]
      })),
      {
        role: 'user',
        parts: [{ text: message }]
      }
    ];

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: {
          parts: [
            {
              text: `أنت "كايل AI" (Kyle AI)، المساعد التعليمي الذكي داخل "${schoolName}" الشبيهة بكلاسيرا. تحدث باللغة العربية بأسلوب ودود وواضح ومختصر.`
            }
          ]
        },
        contents,
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 1024
        }
      })
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || 'حدث خطأ أثناء الاتصال بـ Gemini API.'
      });
    }

    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      'لم أتمكن من توليد إجابة حالياً.';

    res.json({ reply });
  } catch (err) {
    res.status(500).json({ error: 'تعذر الاتصال بخادم Gemini API: ' + err.message });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`المنصة تعمل الآن على: http://localhost:${PORT}`);
});
