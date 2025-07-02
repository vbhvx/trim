const COMMON = new Set(["password", "password1", "12345678", "123456789", "qwertyui", "iloveyou", "11111111", "letmein1", "welcome1", "abc12345"]);

/** 8+ characters (the Rivet flow's rule), not an obviously common password, not the email itself. */
export function passwordProblem(password: string, email?: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (password.length > 200) return "Password is too long.";
  if (COMMON.has(password.toLowerCase())) return "That password is too common. Choose another.";
  if (email && password.toLowerCase() === email.toLowerCase()) return "Password cannot be your email address.";
  return null;
}
