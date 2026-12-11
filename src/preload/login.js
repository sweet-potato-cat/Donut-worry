// 숨김 창에서 저장된 계정으로 로그인할 때만 쓰는 preload.
// 사이트가 띄우는 alert()/confirm()이 닫을 수 없는 대화상자가 되지 않도록 콘솔
// 출력으로 바꾼다(메인 프로세스가 이 로그를 읽어 로그인 실패 사유로 사용)
window.alert = (message) => console.log(`[khu-alert] ${message}`)
window.confirm = () => true
