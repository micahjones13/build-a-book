export default function AuthLayout({ children }: LayoutProps<"/">) {
  return <div className="toy-box mx-auto max-w-md p-8">{children}</div>;
}
