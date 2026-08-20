importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: "AIzaSyBoKAFgbOLoxgBvltqqjxxvhGKpmGNKJG8",
  authDomain: "siddhitva-physio.firebaseapp.com",
  projectId: "siddhitva-physio",
  storageBucket: "siddhitva-physio.firebasestorage.app",
  messagingSenderId: "287156631501",
  appId: "1:287156631501:web:652887c0928f7dae6cb684",
  measurementId: "G-SD54LM1HNV"
};

firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Received background message ', payload);
  const notificationTitle = payload.notification?.title || 'Siddhitva Physiotherapy';
  const notificationOptions = {
    body: payload.notification?.body || 'You have a new notification.',
    icon: '/siddhitva logo.png'
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
