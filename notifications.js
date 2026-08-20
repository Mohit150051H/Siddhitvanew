// Load Firebase scripts dynamically
function loadFirebaseScripts(callback) {
    const appScript = document.createElement('script');
    appScript.src = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js';
    
    const msgScript = document.createElement('script');
    msgScript.src = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js';
    
    appScript.onload = () => {
        document.head.appendChild(msgScript);
    };
    
    msgScript.onload = callback;
    document.head.appendChild(appScript);
}

function initNotifications() {
    const firebaseConfig = {
      apiKey: "AIzaSyBoKAFgbOLoxgBvltqqjxxvhGKpmGNKJG8",
      authDomain: "siddhitva-physio.firebaseapp.com",
      projectId: "siddhitva-physio",
      storageBucket: "siddhitva-physio.firebasestorage.app",
      messagingSenderId: "287156631501",
      appId: "1:287156631501:web:652887c0928f7dae6cb684",
      measurementId: "G-SD54LM1HNV"
    };

    if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
    }
    const messaging = firebase.messaging();

    const VAPID_KEY = "BLznI_kQD8eF3i1hvuuPVIcVkvFLcB3JwROI2CztBuYSWYfBvI--DpWfk6cA8g0HHIogugccV9vHcdsZIL-z0-k";

    Notification.requestPermission().then((permission) => {
      if (permission === 'granted') {
        messaging.getToken({ vapidKey: VAPID_KEY }).then((currentToken) => {
          if (currentToken) {
            saveTokenToSupabase(currentToken);
          }
        }).catch((err) => {
          console.error('An error occurred while retrieving token. ', err);
        });
      }
    });

    messaging.onMessage((payload) => {
      console.log('Message received. ', payload);
      if (typeof showToast === 'function') {
        showToast(payload.notification.title + ' - ' + payload.notification.body);
      } else {
        alert(payload.notification.title + '\n' + payload.notification.body);
      }
    });
}

async function saveTokenToSupabase(token) {
    if (typeof window.supabaseClient === 'undefined') return;
    try {
        const { data: userData, error: userError } = await window.supabaseClient.auth.getUser();
        if (userError || !userData?.user) return;
        
        const { data: profile } = await window.supabaseClient.from('profiles').select('fcm_tokens').eq('id', userData.user.id).single();
        
        let tokens = profile?.fcm_tokens || [];
        if (!tokens.includes(token)) {
            tokens.push(token);
            await window.supabaseClient.from('profiles').update({ fcm_tokens: tokens }).eq('id', userData.user.id);
        }
    } catch (e) {
        console.error("Failed to save FCM token", e);
    }
}

window.addEventListener('load', () => {
    // Check if user is logged in first
    if (typeof window.supabaseClient !== 'undefined') {
        window.supabaseClient.auth.getUser().then(({ data }) => {
            if (data?.user) {
                loadFirebaseScripts(initNotifications);
            }
        });
    }
});
