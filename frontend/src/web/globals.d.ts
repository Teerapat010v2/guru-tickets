// ไลบรารีที่โหลดจาก CDN ตอนใช้งาน (html2canvas, jsPDF, jsQR) และ API ของเบราว์เซอร์ที่ TypeScript ยังไม่มีชนิดให้
declare const html2canvas: any;
declare const jsQR: any;
interface Window {
  html2canvas?: any;
  jspdf?: any;
  SpeechRecognition?: any;
  webkitSpeechRecognition?: any;
  webkitAudioContext?: any;
}
