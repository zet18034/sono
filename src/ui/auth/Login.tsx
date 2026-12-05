import { authError, authState, signInWithGoogle } from '../../data/session'

export function Login() {
  return (
    <div class="login">
      <div class="login-card">
        <div class="brand"><span class="brand-mark" aria-hidden="true" />Sono</div>
        <h1>생각나면 던지세요</h1>
        <p class="muted">Claude가 일정·할 일로 정리해 드려요.</p>
        {authState.value === 'loading'
          ? <p class="muted">확인 중…</p>
          : <button class="btn pri big" onClick={() => signInWithGoogle()}>구글로 로그인</button>}
        {authError.value && <p class="warn" role="alert">{authError.value}</p>}
      </div>
    </div>
  )
}
