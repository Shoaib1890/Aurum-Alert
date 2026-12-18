import * as webpushNs from 'web-push';

const webpush =
  (webpushNs as unknown as { default?: typeof webpushNs }).default ?? webpushNs;
const keys = webpush.generateVAPIDKeys();

console.log('====================================================');
console.log('VOLTA NEWS / AURUM ALERT — VAPID KEY GENERATOR');
console.log('====================================================');
console.log('\nAdd these to .env.local and Vercel Environment Variables:\n');
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${keys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${keys.privateKey}`);
console.log('VAPID_SUBJECT=mailto:notifications@volta.news');
console.log('\nIMPORTANT: Never commit VAPID_PRIVATE_KEY to Git or prefix it with NEXT_PUBLIC_.');
