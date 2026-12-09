import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * A pasted token is exchanged by the route handler, which cannot be reached
 * through a client-side transition, so a native GET form performs the real
 * navigation and works without JavaScript.
 */
export function SetupTokenForm() {
  return (
    <form method="get" action="/api/setup/session" className="space-y-3">
      <Label
        htmlFor="setup-token"
        className="block text-xs font-medium text-[var(--color-fg-secondary)]"
      >
        一次性初始化令牌
      </Label>
      <Input
        id="setup-token"
        name="token"
        required
        placeholder="粘贴安装脚本打印的令牌"
        autoComplete="off"
        spellCheck={false}
        className="font-[family-name:var(--font-mono)]"
      />
      <Button type="submit">打开初始化向导</Button>
    </form>
  );
}
