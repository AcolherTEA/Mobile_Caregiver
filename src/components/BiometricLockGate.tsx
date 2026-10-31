/**
 * Mantido como passthrough: a biometria agora é login na tela de auth
 * (restaura sessão guardada), não overlay de bloqueio com sessão ativa.
 */
export function BiometricLockGate({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
