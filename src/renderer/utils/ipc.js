// 메인 프로세스 이벤트를 구독하고, 구독을 해제하는 함수를 돌려준다(useEffect의 정리 함수로 그대로 반환).
//
// ipcRenderer.removeListener(channel, handler)로는 해제되지 않는다. 렌더러의 함수는
// contextBridge를 건널 때마다 새 프록시로 감싸지기 때문에, 해제할 때 넘긴 handler가
// 등록할 때의 것과 다른 함수로 취급된다. 그래서 등록 시점에 preload가 만들어 돌려주는
// 해제 함수를 써야 한다. (이걸 지키지 않으면 effect가 다시 실행될 때마다 예전 리스너가
// 계속 쌓여, 오래된 상태를 든 핸들러가 창을 닫아버리는 식의 오동작이 생긴다)
export function onIpc(channel, handler) {
  const unsubscribe = window.electron?.ipcRenderer.on(channel, handler)
  return () => unsubscribe?.()
}
