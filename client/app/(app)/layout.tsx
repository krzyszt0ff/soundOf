import { AppNav } from "@/src/components/organisms/AppNav/AppNav";
import styles from "./app.module.css"

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div>{children}</div>
      <AppNav/>
    </>
  );
}