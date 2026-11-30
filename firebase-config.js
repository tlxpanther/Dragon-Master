export const firebaseConfig = {
  apiKey: 'AIzaSyAYEJ30SUn9KnztiJDayUmp7y6wSWlPtWs',
  authDomain: 'dragon-master-c8db1.firebaseapp.com',
  projectId: 'dragon-master-c8db1',
  storageBucket: 'dragon-master-c8db1.firebasestorage.app',
  messagingSenderId: '671527276339',
  appId: '1:671527276339:web:04c2d9795681245bca3846',
  measurementId: 'G-BF3FC6P7L9'
};

export const firebaseConfigured = Object.values(firebaseConfig).every((value) =>
  value && !value.includes('YOUR_FIREBASE')
);
