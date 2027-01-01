# הפעלת החשבונות
כל חלק עצמאי, ואפשר להפעיל רק חלק מהם. אין לשמור סיסמאות או מפתחות במאגר. כל הערכים שנכנסים ל-`SITE` שב-`src/index.html` גלויים לציבור.

מומלץ לפתוח חשבון Gmail נפרד לאתר: הוא ישלח את המיילים, והכתובת שלו תהיה גלויה.

## 1. שרת: פניות, חשבונות ומייל
1. ב-https://script.google.com/create מוחקים את הקוד שבעורך ומדביקים את כל [`deploy/server.gs`](../deploy/server.gs). שומרים.
2. הגדרות הפרויקט (גלגל שיניים) ← מאפייני סקריפט: `OWNER_EMAIL` = הכתובת שתקבל את הפניות. למענה במייל גם `INFO_ALIAS`, למשל `name+info@gmail.com` (הכתובת של החשבון בתוספת `+info`).
3. בוחרים למעלה `setup`, לוחצים "הפעלה" ומאשרים הרשאות. נוצר גיליון "כרטיסיה - משתמשים ופניות".
4. פריסה ← פריסה חדשה ← סוג: אפליקציית אינטרנט. הפעלה בתור: אני. גישה: כל אחד. פריסה.
5. את הכתובת שמסתיימת ב-`/exec` שמים ב-`apiUrl`. את `INFO_ALIAS` שמים ב-`infoEmail`.

אחרי שינוי בקוד: פריסה ← ניהול פריסות ← עריכה ← גרסה חדשה. כך הכתובת נשארת.

## 2. כניסה עם גוגל
1. ב-https://console.cloud.google.com/projectcreate יוצרים פרויקט.
2. ב-https://console.cloud.google.com/auth/overview ממלאים שם אתר ודוא"ל, קהל: External. בעמוד Audience לוחצים Publish app.
3. ב-https://console.cloud.google.com/auth/clients יוצרים Client מסוג Web application. ב-Authorized JavaScript origins: `https://tziporastern.github.io` (בלי לוכסן ובלי המשך).
4. את ה-Client ID שמים ב-`googleClientId`, וגם במאפייני הסקריפט בשם `GOOGLE_CLIENT_ID`. ה-Client secret לא נדרש.

## 3. טלפון
1. ב-https://dash.cloudflare.com ← Workers ← Create Worker. מדביקים את כל [`deploy/phone.js`](../deploy/phone.js) ולוחצים Deploy. ב-Settings ← Variables and Secrets מוסיפים Secret בשם `KEY` עם רצף אקראי ארוך.
2. במערכת של ימות המשיח יוצרים שלוחה עם ההגדרות:
   ```
   type=api
   api_link=https://<כתובת ה-Worker>/?key=<אותו רצף>
   api_hangup_send=no
   ```
3. מחייגים ובודקים את שלושת התפריטים. זיהוי דיבור (חיפוש לפי שם) דורש יחידות במערכת.
4. את המספר שמים ב-`infoPhone`.

המענה הטלפוני נבדק מול התחביר המתועד, ועדיין לא בשיחה אמיתית.

## פרסומות
דף הניהול והמדריך: [docs/ADS.md](ADS.md)

## דיוור
בגיליון, בלשונית `mailing`: נושא, תוכן, ובסטטוס `לשליחה`. מריצים `sendMailing` בעורך הסקריפט. המייל יוצא רק למי שאישר, עם המילה "פרסומת" בנושא וקישור הסרה. יש מכסה יומית של גוגל, ואם היא נגמרת מריצים שוב למחרת.
