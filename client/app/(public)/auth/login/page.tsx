import { PageTransition } from "@/src/components/atoms/PageTransition/PageTransition";
import { LoginForm } from "@/src/components/organisms/LoginForm/LoginForm";

export default function Login () {
  return (
    <PageTransition>
        <LoginForm></LoginForm>
    </PageTransition>
  )
}