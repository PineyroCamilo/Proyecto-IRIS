/** No listener or network transport is installed. No amounts, names or notes are emitted. */
export function emitMonetra(name:'app_open'|'record_saved'|'backup_exported') {
 document.dispatchEvent(new CustomEvent('iris:app',{detail:{app:'monetra',name}}));
}
