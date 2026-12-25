import { PageTransition } from "@/src/components/atoms/PageTransition/PageTransition";
import { Panel } from "@/src/components/atoms/Panel/Panel";
import { BackLink } from "@/src/components/atoms/BackLink/BackLink";

export default function ForgotPassword () {
  return (
    <PageTransition>
        <Panel>
            <BackLink href="/auth"></BackLink>
            <p>Too bad :D</p>
        </Panel>
    </PageTransition>
  )
}