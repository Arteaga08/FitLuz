// Every text the user can read. No brand and no client name here.
const messages = {
  app: {
    name: 'Mi consultorio',
    description: 'Expediente, planes y agenda de tu consultorio.',
    skipToContent: 'Saltar al contenido',
    logoAlt: 'Tu logo',
  },
  common: {
    close: 'Cerrar',
    soon: 'Pronto',
    sections: 'Secciones',
    loading: 'Cargando',
    dismiss: 'Quitar aviso',
  },
  errors: {
    generic: 'Algo salió mal de nuestro lado. Intenta de nuevo.',
    offline: 'No pudimos conectarnos. Revisa tu internet e intenta de nuevo.',
  },
  errorPages: {
    errorTitle: 'Algo salió mal',
    errorText: 'No pudimos mostrar esta pantalla. Intenta de nuevo en un momento.',
    retry: 'Intentar de nuevo',
    notFoundTitle: 'No encontramos esa página',
    notFoundText: 'Puede que el enlace esté mal escrito o que ya no exista.',
    home: 'Ir al inicio',
  },
  auth: {
    back: 'Volver a entrar',
    login: {
      title: 'Entrar',
      email: 'Correo',
      password: 'Contraseña',
      submit: 'Entrar',
      submitting: 'Entrando',
      invalid: 'Correo o contraseña inválidos.',
    },
    code: {
      title: 'Verificación en dos pasos',
      text: 'Escribe el código de 6 números que muestra tu app de autenticación.',
      label: 'Código',
      submit: 'Confirmar',
      submitting: 'Confirmando',
      missing: 'Escribe el código de tu app.',
      incomplete: 'El código tiene 6 números.',
    },
    setup: {
      title: 'Protege tu cuenta',
      text: 'Escanea este código con tu app de autenticación (por ejemplo, Google Authenticator) y escribe los 6 números que te muestre.',
      qrAlt: 'Código QR para tu app de autenticación',
      manual: 'Si no puedes escanearlo, escribe esta clave en tu app:',
      loading: 'Preparando tu código',
      submit: 'Activar',
      submitting: 'Activando',
    },
  },
  owner: {
    sections: {
      home: { label: 'Inicio', title: 'Inicio', empty: 'Aquí verás tu día: citas y pendientes.' },
      patients: { label: 'Pacientes', title: 'Pacientes', empty: 'Aquí estará la lista de tus pacientes.' },
      calendar: { label: 'Agenda', title: 'Agenda', empty: 'Aquí estarán tus citas y pendientes.' },
      log: { label: 'Libreta', title: 'Tu libreta', empty: 'Aquí estarán tus rutinas y tus entrenamientos.' },
      library: { label: 'Biblioteca', title: 'Biblioteca', empty: 'Aquí estarán tus ejercicios y plantillas.' },
    },
    librarySubtitle: 'Ejercicios y plantillas',
    plus: {
      open: 'Agregar',
      title: 'Agregar',
      appointment: { title: 'Nueva cita', text: 'Con un paciente, con hora y cuota' },
      task: { title: 'Nuevo pendiente', text: 'Algo que no se te debe pasar' },
      patient: { title: 'Nuevo paciente', text: 'Se abre su expediente al guardar' },
      workout: { title: 'Empezar entrenamiento', text: 'Elige tu rutina' },
    },
    account: {
      open: 'Tu cuenta',
      title: 'Tu consultorio',
      twoFactor: 'Verificación en dos pasos: activada',
      settings: 'Ajustes',
      password: 'Para cambiar tu contraseña, escríbele a soporte.',
      signOut: 'Salir',
      signingOut: 'Saliendo',
      signOutError: 'No pudimos cerrar tu sesión. Intenta de nuevo.',
    },
  },
  patient: {
    sections: {
      today: { label: 'Hoy', title: 'Hoy', empty: 'Aquí verás la rutina que te toca hoy.' },
      week: { label: 'Semana', title: 'Semana', empty: 'Aquí verás tu semana de entrenamiento.' },
      history: { label: 'Historial', title: 'Historial', empty: 'Aquí verás tus entrenamientos anteriores.' },
      plan: { label: 'Mi plan', title: 'Mi plan', empty: 'Aquí verás tu dieta y tu rutina.' },
      summary: { label: 'Mi resumen', title: 'Mi resumen', empty: 'Aquí verás cómo vas.' },
    },
  },
};

export { messages };
