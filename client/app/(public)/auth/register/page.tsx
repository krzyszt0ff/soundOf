import { PageTransition } from "@/src/components/atoms/PageTransition/PageTransition";
import { RegisterForm } from "@/src/components/organisms/RegisterForm/RegisterForm";

export default function Register () {
  return (
    <PageTransition>
        <RegisterForm></RegisterForm>
    </PageTransition>
  )
}