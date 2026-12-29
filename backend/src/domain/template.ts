import { randomUUID } from 'node:crypto';
import { definitionSchema, type Question } from './survey.js';
const uid = () => randomUUID();
const options = (labels: string[]) => labels.map((label, i) => ({ id: String(i + 1), label }));
const question = (
  title: string,
  type: Question['type'],
  extra: Partial<Question> = {},
): Question => ({
  id: uid(),
  title,
  type,
  required: false,
  options: [],
  rows: [],
  min: 1,
  max: 5,
  minLabel: '',
  maxLabel: '',
  ...extra,
});
const scale = options([
  '1 Muy insatisfecho',
  '2 Insatisfecho',
  '3 Regular',
  '4 Satisfecho',
  '5 Muy satisfecho',
]);
const items = [
  '¿Qué tan satisfecho se encuentra con las condiciones físicas de su lugar de trabajo (oficinas, aulas, laboratorios, etc.)?',
  '¿Qué tan satisfecho se encuentra con los factores ambientales de su ambiente de trabajo (luz, temperatura, calor, humedad, ventilación, ruido, espacio, etc.)?',
  '¿Qué tan satisfecho se encuentra con los recursos que posee la universidad (PC, periféricos, teléfono, impresora, escáner, muebles ergonómicos, transporte, etc.) para desempeñar su trabajo con eficacia?',
  '¿Qué tan satisfecho se encuentra con los espacios que ofrece la universidad para compartir interés social o académico con el grupo de trabajo?',
  '¿Qué tan satisfecho se encuentra con la comunicación con sus jefes y demás áreas en la universidad?',
  '¿Qué tan satisfecho se encuentra con la predisposición del resto de personas de la organización para brindarle apoyo?',
  '¿Qué tan satisfecho se encuentra con la solución de los problemas laborales con sus compañeros de trabajo?',
  '¿Qué tan satisfecho se encuentra con la información que recibe periódicamente sobre los objetivos y políticas de la universidad?',
  '¿Qué tan satisfecho se encuentra con el nivel de comunicación en la que fue informado sobre las funciones y responsabilidades de su trabajo?',
  '¿Qué tan satisfecho se encuentra con las oportunidades de capacitación y desarrollo profesional que ofrece la universidad?',
  '¿Qué tan satisfecho se encuentra con el reconocimiento que recibe en su trabajo?',
  '¿Qué tan satisfecho se encuentra con su trayectoria personal y profesional en esta organización?',
  '¿Qué tan satisfecho se encuentra con la retribución económica recibida de acuerdo a su puesto de trabajo?',
  '¿Qué tan satisfecho se encuentra con el ambiente laboral en su oficina, unidad o área?',
  '¿Qué tan satisfecho se encuentra con el equilibrio entre su vida laboral y personal?',
  '¿Qué tan satisfecho se encuentra con la toma de decisiones o las órdenes implantadas en su área de trabajo?',
  '¿Qué tan satisfecho se encuentra con el nivel de recompensas que brinda la universidad cuando se cumplen metas o logros?',
  '¿Qué tan satisfecho se encuentra con los mecanismos implementados para la prevención, atención y/o sanción del hostigamiento sexual?',
  '¿Qué tan satisfecho se siente trabajando en nuestra organización?',
  '¿Qué tan satisfecho se siente con su compromiso para con la universidad?',
  '¿Qué tan satisfecho se encuentra con la manera en que sus actividades laborales contribuyen al logro de la misión de la universidad?',
];
export function climateTemplate() {
  const dimensions = [
    ['Condiciones de trabajo', 0, 4, 'A. Factores físicos'],
    ['Comunicación y colaboración', 4, 9, 'B. Factores psicosociales'],
    ['Desarrollo profesional', 9, 13, 'B. Factores psicosociales'],
    ['Entorno laboral', 13, 18, 'B. Factores psicosociales'],
    ['Identidad', 18, 21, 'B. Factores psicosociales'],
  ] as const;
  return {
    title: 'Encuesta de satisfacción - Clima laboral',
    code: 'F-A02.01-RH-025',
    version: '02',
    approvalDate: '2024-06-06',
    definition: definitionSchema.parse({
      description:
        'PARA EL PERSONAL ADMINISTRATIVO DE LA UNIVERSIDAD NACIONAL DE CAÑETE\n\nESTIMADO (A) COLABORADOR(A) DE LA UNDC: la aplicación del presente cuestionario tiene por finalidad recoger información sobre el clima laboral en la Universidad. Respetaremos la confidencialidad de sus respuestas.',
      thankYou: 'Muchas gracias por su colaboración.\nUnidad de Recursos Humanos',
      anonymous: true,
      accessMode: 'OPEN',
      identityFields: ['name', 'email'],
      sections: [
        {
          id: uid(),
          title: 'I. Información del encuestado',
          description: 'Seleccione una opción a las siguientes preguntas.',
          questions: [
            question('¿Cuál es su género?', 'single', {
              options: options(['Femenino', 'Masculino']),
            }),
            question('Años que labora', 'single', {
              options: options([
                'Menos de un año',
                'De 1 a 2 años',
                'De 3 a 5 años',
                'Más de 6 años',
              ]),
            }),
            question('Grupo etario', 'select', {
              options: options([
                'De 18 a 25 años',
                'De 26 a 35 años',
                'De 36 a 45 años',
                'De 46 a 55 años',
                'De 55 años a más',
              ]),
            }),
          ],
        },
        ...dimensions.map(([name, start, end, factor], i) => ({
          id: uid(),
          title: `Dimensión ${i + 1}: ${name}`,
          description: `${factor}. Lee cada una de las preguntas y marca una alternativa de la escala de satisfacción.`,
          questions: [
            question(name, 'matrix', {
              options: scale,
              rows: items.slice(start, end).map((label, j) => ({
                id: String(start + j + 1),
                label: `${start + j + 1}. ${label}`,
              })),
            }),
          ],
        })),
        {
          id: uid(),
          title: 'Preguntas abiertas',
          description: 'Comparte tu experiencia y propuestas de mejora.',
          questions: [
            question(
              '¿Cuáles son las tres cosas que menos te gustan de trabajar en la UNDC?',
              'long',
            ),
            question(
              '¿Cuáles son las tres cosas que más te gustan de trabajar en la UNDC?',
              'long',
            ),
            question(
              '¿Qué podríamos hacer para mejorar tu experiencia dentro de la organización?',
              'long',
            ),
            question(
              'Considerando su experiencia dentro de la UNDC, ¿Qué probabilidades hay de que la recomiende a un amigo o familiar?',
              'scale',
              { min: 0, max: 10, minLabel: 'Muy poco probable', maxLabel: 'Muy probable' },
            ),
          ],
        },
      ],
    }),
  };
}
export function blankTemplate() {
  return {
    title: 'Nueva encuesta',
    code: '',
    version: '',
    approvalDate: '',
    definition: definitionSchema.parse({
      sections: [
        {
          id: uid(),
          title: 'Primera sección',
          questions: [question('Escribe tu pregunta', 'short')],
        },
      ],
    }),
  };
}
