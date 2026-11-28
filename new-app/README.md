# विद्यार्थीमित्र सुरक्षित — नवीन अॅप (prototype)

हे जुन्या अॅपपासून वेगळे आहे. सध्या स्वतंत्र prototype `new-app/index.html` येथे आहे; main branch/जुने live app बदललेले नाही.

## Prototype मध्ये सुरू केले
- विद्यार्थी नोंद (नाव, प्रवेश तारीख, मासिक फी, जुनी बाकी, पालक फोन)
- जमा नोंद व तारीख/महिने/नोंद
- डॅशबोर्ड आणि साधा रिपोर्ट
- फोन browser localStorage मध्ये auto-save
- अॅप उघडल्यावर आजचा snapshot (दिवसाला एक) आणि snapshot डाउनलोड
- JSON export/import restore; restore आधी snapshot घेणे आणि confirmation

## पुढील काम (release पूर्वी आवश्यक)
1. जुने JSON/backups सुरक्षितपणे तपासणे, तारीखवार नोंदी एकत्र व duplicate तपासणे; incomplete data असल्यास स्पष्ट flag.
2. Firebase/Firestore central cloud database जोडणे (project configuration/permissions आवश्यक; secrets कधीही public repo मध्ये न ठेवणे).
3. Offline-first queue, sync status, conflict/empty-cloud protection.
4. जुना app feature parity: June–May fee allocation, joining month, partial/excess payments, old balance calculation, student history, reminders/WhatsApp, receipts/QR, PDF/image/date-wise reports, edit/delete, backups restore preview.
5. Daily cloud backup schedule/retention. Browser-based auto snapshot currently only runs when app opens; true scheduled cloud backup requires server/cloud scheduler.
6. Phone testing, JS error check, restore test, release APK/PWA.

## Safety
Do not replace or delete the old live app or original backups. This prototype is not yet the production app and does not yet sync to cloud.
