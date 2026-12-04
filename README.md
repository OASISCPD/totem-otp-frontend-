# Tótem OTP standalone

Maqueta del tótem con celular y OTP después del DNI. El sitio arranca directamente en el Home, con datos ficticios y comprobantes simulados.

```powershell
npm ci
npm run dev
```

Abrí [el tótem local](http://localhost:5173/). Usá **Simular escaneo de DNI**, confirmá o editá el celular e ingresá **2026**. En **Controles de demo** podés elegir el caso sin celular registrado.

```powershell
npm run build
npm run preview
```

El build genera `dist/` para servir como sitio estático. La maqueta funciona sin backend, cuenta de acceso, credenciales ni repositorio de la impresora.

[Guía de escenarios](docs/otp-demo.md)
