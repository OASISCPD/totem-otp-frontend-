export function KioskBackground() {
  return (
    <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none -z-0">
      <div className="app-bg-orb app-bg-orb--top absolute top-[-10%] right-[-10%] w-[150%] aspect-square rounded-full blur-[100px]"></div>
      <div className="app-bg-orb app-bg-orb--bottom absolute bottom-[-10%] left-[-10%] w-[120%] aspect-square rounded-full blur-[90px]"></div>
    </div>
  );
}
