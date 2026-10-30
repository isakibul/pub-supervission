import LoginForm from "@/components/loginForm";

export const metadata = { title: "Supervisor Sign In | PUBSupervise" };

export default function SupervisorLogin() {
  return <LoginForm role="supervisor" />;
}
