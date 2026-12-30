"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";

import { Aviso } from "@/components/ui/aviso";
import { Boton, BotonLink } from "@/components/ui/boton";
import { Campo, clasesCampo } from "@/components/ui/campo";
import { Tarjeta } from "@/components/ui/tarjeta";
import { sendVerificationEmail, signIn, signOut, signUp, useSession } from "@/lib/auth-client";
import {
  LARGO_MINIMO_CONTRASENA,
  crearCuentaPideVerificar,
  faltaVerificarEmail,
  mensajeDeErrorDeCuenta,
  validarCuenta,
  type ErroresCuenta,
  type ModoCuenta,
} from "@/lib/cuenta";
import { NOMBRE_USUARIO_MAX, validarNombreUsuario } from "@/lib/nombre-usuario";
import { Turnstile, captchaHabilitado } from "@/components/cuenta/turnstile";

interface Props {
  /** Ruta interna a la que se vuelve al terminar (ya validada con `rutaSegura`). */
  destino: string;
  modoInicial: ModoCuenta;
  /** Solo se ofrece Google si el servidor tiene las credenciales configuradas. */
  googleHabilitado: boolean;
}

const TEXTOS: Record<ModoCuenta, { titulo: string; bajada: string; boton: string; enviando: string }> = {
  entrar: {
    titulo: "Iniciá sesión",
    bajada: "Entrá para guardar tus cálculos y volver a verlos cuando quieras.",
    boton: "Iniciar sesión",
    enviando: "Ingresando…",
  },
  crear: {
    titulo: "Creá tu cuenta",
    bajada: "Con una cuenta podés guardar tus cálculos y compartirlos con un link.",
    boton: "Crear cuenta",
    enviando: "Creando cuenta…",
  },
};

/** Pantalla de cuenta: iniciar sesión o crear una, con email y contraseña (y Google si está disponible). */
export function FormularioCuenta({ destino, modoInicial, googleHabilitado }: Props) {
  const router = useRouter();
  const { data: sesion, isPending } = useSession();
  const [modo, setModo] = useState<ModoCuenta>(modoInicial);
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verPassword, setVerPassword] = useState(false);
  const [errores, setErrores] = useState<ErroresCuenta>({});
  const [errorServidor, setErrorServidor] = useState("");
  const [enviando, setEnviando] = useState(false);
  /** Email al que se mandó (o hay que mandar) el enlace de confirmación; si hay valor, se muestra "Revisá tu correo". */
  const [pendienteDeVerificar, setPendienteDeVerificar] = useState<string | null>(null);
  const [reenvio, setReenvio] = useState<"inactivo" | "enviando" | "enviado" | "error">("inactivo");
  // Captcha (Turnstile). El token es de un solo uso: se reinicia el widget tras cada intento fallido.
  const [tokenCaptcha, setTokenCaptcha] = useState<string | null>(null);
  const [reinicioCaptcha, setReinicioCaptcha] = useState(0);
  const refNombre = useRef<HTMLInputElement>(null);
  const refEmail = useRef<HTMLInputElement>(null);
  const refPassword = useRef<HTMLInputElement>(null);
  const id = useId();
  const idNombre = `${id}-nombre`;
  const idEmail = `${id}-email`;
  const idPassword = `${id}-password`;
  const textos = TEXTOS[modo];

  function cambiarModo(nuevo: ModoCuenta) {
    if (nuevo === modo) return;
    setModo(nuevo);
    setErrores({});
    setErrorServidor("");
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    setErrorServidor("");

    const encontrados = validarCuenta({ modo, email, password });
    if (modo === "crear") {
      const errorNombre = validarNombreUsuario(nombre);
      if (errorNombre) encontrados.nombre = errorNombre;
    }
    setErrores(encontrados);
    if (encontrados.nombre) return refNombre.current?.focus();
    if (encontrados.email) return refEmail.current?.focus();
    if (encontrados.password) return refPassword.current?.focus();

    // El captcha (si está activo) debe estar resuelto antes de mandar.
    if (captchaHabilitado && !tokenCaptcha) {
      setErrorServidor("Esperá un momento a que termine la verificación de seguridad y probá de nuevo.");
      return;
    }

    setEnviando(true);
    const correo = email.trim();
    // El token del captcha es de un solo uso; viaja en el header que valida el servidor.
    const opcionesCaptcha = tokenCaptcha ? { headers: { "x-captcha-response": tokenCaptcha } } : undefined;
    try {
      const { data, error } =
        modo === "entrar"
          ? await signIn.email({ email: correo, password }, opcionesCaptcha)
          : await signUp.email({ email: correo, password, name: nombre.trim() }, opcionesCaptcha);
      if (error) {
        // Se usó el token: pedimos uno nuevo para el próximo intento.
        setReinicioCaptcha((n) => n + 1);
        // Cuenta sin confirmar: en vez de un error, se ofrece reenviar el mail.
        if (modo === "entrar" && faltaVerificarEmail(error)) {
          setReenvio("inactivo");
          setPendienteDeVerificar(correo);
          return;
        }
        setErrorServidor(mensajeDeErrorDeCuenta(error));
        return;
      }
      // Con verificación obligatoria, crear la cuenta no abre sesión: hay que confirmar el email primero.
      if (modo === "crear" && crearCuentaPideVerificar(data)) {
        setReenvio("inactivo");
        setPendienteDeVerificar(correo);
        return;
      }
      router.replace(destino);
      router.refresh();
    } catch {
      setReinicioCaptcha((n) => n + 1);
      setErrorServidor(mensajeDeErrorDeCuenta(null));
    } finally {
      setEnviando(false);
    }
  }

  /** Vuelve a mandar el mail de confirmación a la dirección pendiente. */
  async function reenviarConfirmacion() {
    if (!pendienteDeVerificar || reenvio === "enviando") return;
    setReenvio("enviando");
    try {
      const { error } = await sendVerificationEmail({ email: pendienteDeVerificar, callbackURL: destino });
      setReenvio(error ? "error" : "enviado");
    } catch {
      setReenvio("error");
    }
  }

  function volverAlFormulario() {
    setPendienteDeVerificar(null);
    setReenvio("inactivo");
    setModo("entrar");
    setErrores({});
    setErrorServidor("");
  }

  async function conGoogle() {
    setErrorServidor("");
    setEnviando(true);
    try {
      const { error } = await signIn.social({ provider: "google", callbackURL: destino });
      if (error) setErrorServidor(mensajeDeErrorDeCuenta(error));
    } catch {
      setErrorServidor(mensajeDeErrorDeCuenta(null));
    } finally {
      setEnviando(false);
    }
  }

  if (isPending) {
    return (
      <Tarjeta aria-busy="true">
        <p className="text-sm text-gray-700">Cargando…</p>
      </Tarjeta>
    );
  }

  if (sesion) {
    return (
      <Tarjeta className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold text-primary-900">Ya iniciaste sesión</h1>
        <p className="text-base text-gray-700">
          Estás usando la cuenta <strong className="break-all">{sesion.user.email}</strong>.
        </p>
        <div className="flex flex-wrap gap-3">
          <BotonLink href={destino}>Seguir con mi cálculo</BotonLink>
          <Boton
            variante="secundario"
            onClick={async () => {
              await signOut();
              router.refresh();
            }}
          >
            Cerrar sesión
          </Boton>
        </div>
      </Tarjeta>
    );
  }

  if (pendienteDeVerificar) {
    return (
      <Tarjeta className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold text-primary-900">Revisá tu correo</h1>
        <p className="text-base text-gray-700">
          Para activar tu cuenta, confirmá tu email con el enlace que enviamos a{" "}
          <strong className="break-all">{pendienteDeVerificar}</strong>. Cuando lo hagas, ya podés iniciar sesión.
        </p>
        <p className="text-sm text-gray-700">Si no lo ves, mirá en spam o correo no deseado.</p>
        <div role="status" aria-live="polite" className="min-h-6 text-sm text-gray-700">
          {reenvio === "enviado" ? "Listo, te mandamos el mail de nuevo." : null}
          {reenvio === "error" ? "No pudimos reenviarlo. Esperá un momento y probá de nuevo." : null}
        </div>
        <div className="flex flex-wrap gap-3">
          <Boton onClick={reenviarConfirmacion} disabled={reenvio === "enviando"}>
            {reenvio === "enviando" ? "Enviando…" : "Reenviar el mail"}
          </Boton>
          <Boton variante="secundario" onClick={volverAlFormulario}>
            Volver a iniciar sesión
          </Boton>
        </div>
      </Tarjeta>
    );
  }

  return (
    <Tarjeta className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold text-primary-900">{textos.titulo}</h1>
        <p className="text-base text-gray-700">{textos.bajada}</p>
      </div>

      <div role="group" aria-label="Tipo de acceso" className="grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1">
        {(["entrar", "crear"] as const).map((opcion) => (
          <button
            key={opcion}
            type="button"
            aria-pressed={modo === opcion}
            onClick={() => cambiarModo(opcion)}
            className={
              "relative rounded-lg px-3 py-2 text-sm font-semibold transition-colors before:absolute before:inset-x-0 before:-inset-y-1 before:content-[''] " +
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700 " +
              (modo === opcion ? "bg-white text-primary-900 shadow-sm" : "text-gray-700 hover:text-primary-900")
            }
          >
            {opcion === "entrar" ? "Ya tengo cuenta" : "Soy nuevo"}
          </button>
        ))}
      </div>

      <form onSubmit={enviar} noValidate className="flex flex-col gap-5" aria-busy={enviando}>
        {modo === "crear" ? (
          <Campo
            idControl={idNombre}
            etiqueta="Nombre de usuario"
            descripcion={`Es el que verás arriba, en tu cuenta. Sin espacios ni símbolos, hasta ${NOMBRE_USUARIO_MAX} caracteres.`}
            error={errores.nombre}
            idError={`${idNombre}-error`}
          >
            <input
              ref={refNombre}
              id={idNombre}
              type="text"
              autoComplete="nickname"
              maxLength={NOMBRE_USUARIO_MAX}
              placeholder="Ej: lucrecia"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              aria-invalid={Boolean(errores.nombre)}
              aria-describedby={errores.nombre ? `${idNombre}-error` : undefined}
              className={clasesCampo(Boolean(errores.nombre))}
            />
          </Campo>
        ) : null}

        <Campo idControl={idEmail} etiqueta="Email" error={errores.email} idError={`${idEmail}-error`}>
          <input
            ref={refEmail}
            id={idEmail}
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="nombre@correo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(errores.email)}
            aria-describedby={errores.email ? `${idEmail}-error` : undefined}
            className={clasesCampo(Boolean(errores.email))}
          />
        </Campo>

        <Campo
          idControl={idPassword}
          etiqueta="Contraseña"
          descripcion={modo === "crear" ? `Mínimo ${LARGO_MINIMO_CONTRASENA} caracteres.` : undefined}
          error={errores.password}
          idError={`${idPassword}-error`}
        >
          <input
            ref={refPassword}
            id={idPassword}
            type={verPassword ? "text" : "password"}
            autoComplete={modo === "entrar" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(errores.password)}
            aria-describedby={errores.password ? `${idPassword}-error` : undefined}
            className={clasesCampo(Boolean(errores.password))}
          />
          <label className="mt-1 flex w-fit items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={verPassword}
              onChange={(e) => setVerPassword(e.target.checked)}
              className="size-4 accent-primary-700"
            />
            Mostrar contraseña
          </label>
        </Campo>

        {modo === "entrar" ? (
          <p className="-mt-2 text-sm">
            <Link
              href="/olvide"
              className="relative rounded font-medium text-gray-700 underline underline-offset-2 before:absolute before:inset-x-0 before:-top-3 before:-bottom-[15px] before:content-[''] hover:text-primary-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700"
            >
              ¿Olvidaste tu contraseña?
            </Link>
          </p>
        ) : null}

        {errorServidor ? (
          <div role="alert">
            <Aviso tono="advertencia" titulo={modo === "entrar" ? "No pudimos iniciar sesión" : "No pudimos crear la cuenta"}>
              {errorServidor}
            </Aviso>
          </div>
        ) : null}

        <Turnstile onToken={setTokenCaptcha} reiniciar={reinicioCaptcha} />

        <Boton type="submit" disabled={enviando} className="w-full">
          {enviando ? textos.enviando : textos.boton}
        </Boton>
      </form>

      {googleHabilitado ? (
        <div className="flex flex-col gap-3">
          <p className="text-center text-sm text-gray-500">o</p>
          <Boton variante="secundario" onClick={conGoogle} disabled={enviando} className="w-full">
            Continuar con Google
          </Boton>
        </div>
      ) : null}

      <p className="text-sm text-gray-700">
        Tu cálculo en curso no se pierde: queda en este navegador y lo retomás al volver.{" "}
        <Link
          href={destino}
          className="relative rounded font-medium underline underline-offset-2 before:absolute before:inset-x-0 before:-inset-y-3.5 before:content-[''] hover:text-primary-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700"
        >
          Volver sin iniciar sesión
        </Link>
      </p>
    </Tarjeta>
  );
}
