// I6: html2pdf is now BUNDLED through npm (html2pdf.js), instead of being loaded
// from a cdnjs <script> tag whose pinned version (0.10.1) had known security holes.
// The existing PDF code calls window.html2pdf(...), so we expose the bundled copy
// on window once, early, keeping every call site working exactly as before.
import html2pdf from 'html2pdf.js';

if (typeof window !== 'undefined' && !(window as any).html2pdf) {
  (window as any).html2pdf = html2pdf;
}
