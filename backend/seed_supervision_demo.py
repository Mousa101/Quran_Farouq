"""بيانات تجريبية لملف الإشراف الفني (محليًا فقط) — عبر الـ API ليمرّ كل شيء بنفس قواعد الموقع.

ينشئ (ويحذف نسخته السابقة إن وُجدت، فتشغيله مرة ثانية لا يكرّر):
  - المسابقة السنوية 2025 و2026: مشاركون من طلاب المركز (بمجموعاتهم) ومن المجتمع المحلي
  - الحافظ الصغير: 4 سجلات
  - التلاوة والتجويد: 7 سجلات على 4 مستويات
  - المفصّل: 6 سجلات على 4 مستويات
  - متابعة الدروس: 4 زيارات صفية (3 معتمدة + مسودة)، إحداها اطّلع عليها المعلم وعلّق

يحتاج: الخادم يعمل على :8001، وseed_demo.py + seed_features_demo.py شُغّلا قبله.
  .venv/Scripts/python.exe seed_supervision_demo.py
"""
import json
import os
import urllib.error
import urllib.request

API = os.environ.get("SEED_API", "http://127.0.0.1:8001/api")
TAG = "[تجريبي]"   # يُكتب في الملاحظات لتمييز البيانات التجريبية وحذفها عند إعادة التشغيل


def call(method, path, body=None, token=None):
    req = urllib.request.Request(API + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json",
                                          **({"Authorization": "Bearer " + token} if token else {})})
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"null")


def login(email, password):
    st, r = call("POST", "/auth/login", {"email": email, "password": password})
    assert st == 200, f"login {email}: {st}"
    return r.get("access_token") or r.get("token")


def ok(st, r, what):
    if st != 200:
        raise SystemExit(f"✗ {what}: {st} {r}")


A = login("admin@faruq.com", "admin123")
groups = call("GET", "/groups", token=A)[1]
noor = next(g for g in groups if "النور" in g["name"])
fajr = next((g for g in groups if g["id"] != noor["id"]), noor)
gstudents = {g["id"]: call("GET", f"/groups/{g['id']}/students", token=A)[1] for g in (noor, fajr)}
center = [(s["name"], g) for g in (noor, fajr) for s in gstudents[g["id"]]]

# ---------- تنظيف النسخة التجريبية السابقة
for year in (2025, 2026):
    for r in call("GET", f"/annual-competition?year={year}", token=A)[1].get("rows", []):
        if TAG in (r.get("notes") or ""):
            call("DELETE", f"/annual-competition/{r['id']}", token=A)
for kind in ("young_hafiz", "tajweed", "mufassal"):
    for r in call("GET", f"/supervision/records?kind={kind}", token=A)[1]:
        if TAG in (r.get("notes") or ""):
            call("DELETE", f"/supervision/records/{r['id']}", token=A)
for o in call("GET", "/lesson-observations", token=A)[1]["observations"]:
    if TAG in (o.get("general_notes") or ""):
        call("DELETE", f"/lesson-observations/{o['id']}", token=A)

# ---------- المسابقة السنوية
call("POST", "/annual-competition/years", {"year": 2025, "pass_mark": 70}, A)
call("POST", "/annual-competition/years", {"year": 2026, "pass_mark": 70}, A)
annual = [
    (2026, center[0][0], "5 أجزاء", 94, "2026-04-18", "center", center[0][1]["id"], "0791110001", "عمان - جبل النصر"),
    (2026, center[1][0], "10 أجزاء", 86, "2026-04-18", "center", center[1][1]["id"], "0791110002", "عمان - ماركا"),
    (2026, center[2][0], "5 أجزاء", 62, "2026-04-18", "center", center[2][1]["id"], "0791110003", "عمان - الهاشمي"),
    (2026, "عبد الرحمن خالد سليم", "15 جزءًا", 91, "2026-04-19", "community", None, "0791110004", "الزرقاء"),
    (2026, "يحيى محمود عودة", "القرآن كاملًا", 97, "2026-04-19", "community", None, "0791110005", "عمان - طبربور"),
    (2026, "زيد عمر الحسن", "10 أجزاء", 68, "2026-04-19", "community", None, "0791110006", "عمان - النزهة"),
    (2025, center[0][0], "3 أجزاء", 88, "2025-04-12", "center", center[0][1]["id"], "0791110001", "عمان - جبل النصر"),
    (2025, "أسامة فراس", "5 أجزاء", 79, "2025-04-12", "community", None, "0791110007", "الرصيفة"),
]
for year, name, level, score, date, src, gid, phone, home in annual:
    st, r = call("POST", "/annual-competition", {
        "year": year, "student_name": name, "level": level, "score": score, "competition_date": date,
        "source": src, "group_id": gid, "phone": phone, "residence": home, "notes": TAG}, A)
    ok(st, r, f"annual {name}")
print(f"✓ المسابقة السنوية: {len(annual)} مشاركين (2025 و2026)")


def rec(kind, **f):
    st, r = call("POST", "/supervision/records", {"kind": kind, "notes": TAG, **f}, A)
    ok(st, r, f"{kind} {f.get('full_name')}")


# ---------- الحافظ الصغير
rec("young_hafiz", full_name=center[0][0], level="3 أجزاء", juz_count=3, score=92, school_grade="الصف الرابع",
    obtained_date="2026-03-05", place="مركز الفاروق", source="center", group_id=center[0][1]["id"])
rec("young_hafiz", full_name=center[3][0] if len(center) > 3 else "سامر علي", level="5 أجزاء", juz_count=5, score=88,
    school_grade="الصف الخامس", obtained_date="2026-03-05", place="مركز الفاروق", source="center",
    group_id=(center[3][1] if len(center) > 3 else noor)["id"])
rec("young_hafiz", full_name="ليث أحمد الشريف", level="4 أجزاء", juz_count=4, score=81, school_grade="الصف الثالث",
    obtained_date="2026-03-12", place="مديرية أوقاف عمان", source="community", residence="عمان - ماركا")
rec("young_hafiz", full_name="حسن يوسف داود", level="3 أجزاء", juz_count=3.5, score=76, school_grade="الصف الرابع",
    obtained_date="2026-03-12", place="مديرية أوقاف عمان", source="community", residence="عمان - الهاشمي")
print("✓ الحافظ الصغير: 4")

# ---------- التلاوة والتجويد
tajweed = [
    (center[0][0], "تمهيدية", "أحمد خالد", True, True, True, "2026-02-20", "center", center[0][1]["id"]),
    (center[1][0], "تمهيدية", "أحمد خالد", True, False, True, "2026-02-20", "center", center[1][1]["id"]),
    (center[2][0], "متوسطة", "أحمد خالد", True, True, True, "2026-05-02", "center", center[2][1]["id"]),
    ("مالك سعيد نوفل", "متوسطة", "محمود يوسف", True, True, False, "2026-05-02", "community", None),
    ("بلال عادل منصور", "متقدمة", "محمود يوسف", True, True, True, "2026-08-14", "community", None),
    ("إياد ناصر العلي", "تلاوة عامة", "أحمد خالد", True, True, True, "2026-01-10", "community", None),
    (center[3][0] if len(center) > 3 else "قصي جمال", "متقدمة", "محمود يوسف", False, True, True, "2026-08-14", "center",
     (center[3][1] if len(center) > 3 else noor)["id"]),
]
for name, level, teacher, th, pr, mem, date, src, gid in tajweed:
    rec("tajweed", full_name=name, level=level, teacher=teacher, theory_passed=th, practical_passed=pr,
        memorization_passed=mem, overall_passed=th and pr and mem, obtained_date=date, place="دورة المركز",
        source=src, group_id=gid)
print(f"✓ التلاوة والتجويد: {len(tajweed)}")

# ---------- المفصّل
mufassal = [
    (center[0][0], "5 أجزاء", 93, True, "2026-06-10", "center", center[0][1]["id"]),
    (center[1][0], "10 أجزاء", 85, True, "2026-06-10", "center", center[1][1]["id"]),
    (center[2][0], "5 أجزاء", 58, False, "2026-06-10", "center", center[2][1]["id"]),
    ("أنس رائد الكيلاني", "20 جزءًا", 90, True, "2026-06-11", "community", None),
    ("معتز وليد حمدان", "10 أجزاء", 74, True, "2026-06-11", "community", None),
    ("عمرو هاني سالم", "30 جزءًا", 96, True, "2026-06-12", "community", None),
]
for name, level, score, passed, date, src, gid in mufassal:
    rec("mufassal", full_name=name, level=level, score=score, overall_passed=passed, obtained_date=date,
        place="لجنة اختبارات المفصّل", source=src, group_id=gid)
print(f"✓ المفصّل: {len(mufassal)}")

# ---------- متابعة الدروس
crit = call("GET", "/lesson-observations/criteria", token=A)[1]
keys = [it["key"] for d in crit["domains"] for it in d["items"]]


def ratings(pattern):
    return {k: pattern[i % len(pattern)] for i, k in enumerate(keys)}


obs_ids = []
visits = [
    (noor, "2026-11-08", "16:00", "17:30", "مجدولة", "حفظ ومراجعة", [4, 3, 4, 4, 3],
     "تصحيح دقيق للتجويد، وحزم لطيف في ضبط الحلقة.", "إشغال الطلاب المنتظرين أثناء التسميع.",
     "تخصيص ورقة مراجعة للمنتظرين، وتنويع أسلوب التحفيز.", "2026-12-06", "final"),
    (noor, "2026-11-29", "16:05", "17:20", "متابعة لزيارة سابقة", "مراجعة", [4, 4, 3, 4, 4, 4],
     "تحسّن واضح في تنظيم دور التسميع بعد الزيارة السابقة.", "تسجيل التسميع في النظام أولًا بأول.",
     "الاستمرار، ومتابعة تسجيل التسميع يوميًا.", None, "final"),
    (fajr, "2026-11-15", "17:00", "18:00", "مفاجئة", "حفظ جديد", [3, 2, 3, 2, 3],
     "علاقة طيبة مع الطلاب.", "بدء الحلقة متأخرًا، وقلة التصحيح في مخارج الحروف.",
     "الالتزام بالوقت، وتخصيص 10 دقائق للتجويد في بداية كل حلقة.", "2026-12-13", "final"),
    (fajr, "2026-12-06", "17:00", "", "مجدولة", "حفظ ومراجعة", [3, 3, 4], "", "", "", None, "draft"),
]
for g, date, t1, t2, vtype, ltype, pattern, strong, weak, recs, follow, status in visits:
    sheikh = g.get("sheikh_id")
    ctx = call("GET", f"/lesson-observations/visit-context?group_id={g['id']}&date={date}", token=A)[1]
    body = {"sheikh_id": sheikh, "group_id": g["id"], "date": date, "time_from": t1, "time_to": t2,
            "visit_type": vtype, "lesson_type": ltype, "ratings": ratings(pattern),
            "item_notes": {keys[1]: "بدأت الحلقة بعد موعدها بعشر دقائق"} if 2 in pattern else {},
            "strengths": strong, "improvements": weak, "recommendations": recs,
            "general_notes": f"{TAG} الطلاب متفاعلون والمكان مهيّأ.", "follow_up_date": follow, "status": status,
            "students_total": ctx.get("students_total") or 5, "students_present": ctx.get("students_present") or 4,
            "students_recited": ctx.get("students_recited") or 3}
    st, r = call("POST", "/lesson-observations", body, A)
    ok(st, r, f"visit {date}")
    obs_ids.append(r["id"])
# المعلم يطّلع على الزيارة الأولى ويعلّق
T = login("teacher@faruq.com", "teacher123")
st, r = call("PATCH", f"/lesson-observations/{obs_ids[0]}/acknowledge",
             {"comment": "جزاكم الله خيرًا، سأجهّز ورقة مراجعة للمنتظرين من الأسبوع القادم."}, T)
print(f"✓ متابعة الدروس: {len(visits)} زيارات (اطّلاع المعلم: {st})")
print("\nتمت إضافة بيانات الإشراف الفني التجريبية. تشغيل السكربت مرة ثانية يستبدلها ولا يكرّرها.")
