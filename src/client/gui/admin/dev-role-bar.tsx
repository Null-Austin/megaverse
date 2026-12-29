import React, { useState } from "@rbxts/react";
import { Players, ReplicatedStorage } from "@rbxts/services";
import type { RoleName } from "shared/moderation/types";
import { BLUE, BORDER, CARD, CORNER_CTRL, DARK, GOLD, GREY, PUTTY, RED, WHITE } from "../common/theme";

const ROLES: { id: RoleName; label: string; color: Color3 }[] = [
  { id: "user", label: "user", color: GREY },
  { id: "contributor", label: "contrib", color: BLUE },
  { id: "playtester", label: "playtest", color: GOLD },
  { id: "tester", label: "tester", color: GOLD },
  { id: "moderator", label: "mod", color: BLUE },
  { id: "admin", label: "admin", color: BLUE },
  { id: "buddy", label: "buddy", color: GOLD },
  { id: "developer", label: "dev", color: RED },
];

/**
 * Compact role preview switcher rendered ONLY when your base role is `developer`.
 * Lets you impersonate `user`, `tester`, `moderator`, etc. to test permissions and UI,
 * while always letting you jump back to `developer`. Also usable via `/role <name>`.
 */
export function DevRoleBar({ currentRole }: { currentRole: string }) {
  const [open, setOpen] = useState(false);

  const switchTo = (role: RoleName) => {
    const remote = ReplicatedStorage.FindFirstChild("AdminRemotes")?.FindFirstChild("DevSwitchRole") as RemoteEvent | undefined;
    remote?.FireServer(role);
    setOpen(false);
  };

  return (
    <screengui key="DevRoleBar" ResetOnSpawn={false} DisplayOrder={15}>
      <frame AnchorPoint={new Vector2(1, 0)} Position={new UDim2(1, -12, 0, 42)} Size={UDim2.fromOffset(0, 24)} AutomaticSize={Enum.AutomaticSize.X} BackgroundTransparency={1}>
        <uilistlayout FillDirection={Enum.FillDirection.Horizontal} HorizontalAlignment={Enum.HorizontalAlignment.Right} Padding={new UDim(0, 4)} />
        {open &&
          ROLES.map((r) => (
            <textbutton
              key={r.id}
              Size={UDim2.fromOffset(56, 22)}
              BackgroundColor3={currentRole === r.id ? CARD : DARK}
              BorderSizePixel={0}
              Font={Enum.Font.RobotoMono}
              Text={r.label}
              TextSize={10}
              TextColor3={currentRole === r.id ? WHITE : r.color}
              Event={{ Activated: () => switchTo(r.id) }}
            >
              <uicorner CornerRadius={CORNER_CTRL} />
              <uistroke Color={currentRole === r.id ? r.color : BORDER} Thickness={1} />
            </textbutton>
          ))}
        <textbutton
          Size={UDim2.fromOffset(92, 22)}
          BackgroundColor3={DARK}
          BorderSizePixel={0}
          Font={Enum.Font.RobotoMono}
          Text={`ROLE:${currentRole.upper()}`}
          TextSize={10}
          TextColor3={GOLD}
          Event={{ Activated: () => setOpen((v) => !v) }}
        >
          <uicorner CornerRadius={CORNER_CTRL} />
          <uistroke Color={open ? GOLD : BORDER} Thickness={1} />
        </textbutton>
      </frame>
    </screengui>
  );
}
