/**
 * Megaverse visual direction: CRT Hardware & Late-2000s Workshop OS.
 * Warm phosphor ink on matte monitor charcoal, crisp 1px housing borders,
 * zero puffy glassmorphism, zero purple-to-blue AI gradients.
 */

export const WHITE = Color3.fromRGB(236, 238, 232); // warm phosphor ink
export const PUTTY = Color3.fromRGB(196, 202, 212); // brushed silver secondary text
export const GREY = Color3.fromRGB(132, 139, 150);  // muted rail readout
export const DARK = Color3.fromRGB(18, 21, 27);     // monitor bezel base
export const CARD = Color3.fromRGB(26, 31, 40);     // recessed hardware bay
export const BORDER = Color3.fromRGB(52, 60, 74);   // 1px chassis stroke

export const RED = Color3.fromRGB(223, 63, 63);     // RSoD crimson — killer / danger / destructive
export const BLUE = Color3.fromRGB(60, 164, 240);   // Circuit blue — survivor / active / power
export const GOLD = Color3.fromRGB(242, 182, 68);   // Signal amber — community / R&D / cheese / malice
export const GREEN = Color3.fromRGB(88, 196, 138);  // Terminal green — healthy / resolved / live

export const FONT_DISPLAY = Enum.Font.GothamBold;
export const FONT_BODY = Enum.Font.GothamMedium;
export const FONT_MONO = Enum.Font.RobotoMono;

// Crisp hardware corners — intentionally tighter than generic rounded kits
export const CORNER_PANEL = new UDim(0, 4);
export const CORNER_CTRL = new UDim(0, 2);
