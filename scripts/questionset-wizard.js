#!/usr/bin/env node
'use strict';

/**
 * QuestionSet Schema Wizard
 *
 * Interactive CLI to generate the question_set_schema JSON
 * for the QuestionSet config sheet (pestaña 1).
 *
 * Usage:
 *   node scripts/questionset-wizard.js
 *   node scripts/questionset-wizard.js --from-db <siteId>
 *   node scripts/questionset-wizard.js --from-json <file.json>
 */

const readline = require('readline');
const fs = require('fs');
const path = require('path');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function ask(question, defaultVal) {
  return new Promise(resolve => {
    const suffix = defaultVal !== undefined ? ` [${defaultVal}]` : '';
    rl.question(question + suffix + ': ', answer => {
      resolve(answer.trim() || (defaultVal !== undefined ? String(defaultVal) : ''));
    });
  });
}

function askYesNo(question, defaultVal) {
  return new Promise(resolve => {
    const suffix = defaultVal ? ' [Y/n]' : ' [y/N]';
    rl.question(question + suffix + ': ', answer => {
      const a = answer.trim().toLowerCase();
      if (a === '') resolve(defaultVal);
      else resolve(a === 'y' || a === 'yes' || a === 'si' || a === 's');
    });
  });
}

function askChoice(question, options) {
  return new Promise(resolve => {
    console.log('\n' + question);
    options.forEach((opt, i) => {
      console.log(`  ${i + 1}) ${opt}`);
    });
    rl.question('Elegí una opción: ', answer => {
      const idx = parseInt(answer.trim(), 10) - 1;
      if (idx >= 0 && idx < options.length) resolve(options[idx]);
      else resolve(options[0]);
    });
  });
}

function printHeader() {
  console.log('');
  console.log('╔══════════════════════════════════════════════╗');
  console.log('║   QuestionSet Schema Wizard                 ║');
  console.log('║   Genera el JSON para question_set_schema   ║');
  console.log('╚══════════════════════════════════════════════╝');
  console.log('');
}

function printSchema(schema) {
  console.log('\n═══════════════════════════════════════════');
  console.log('question_set_schema generado:');
  console.log('═══════════════════════════════════════════\n');
  console.log(JSON.stringify(schema, null, 2));
  console.log('');
}

function printSummary(schema) {
  console.log('\n── Resumen ──────────────────────────────────');
  console.log(`Total de preguntas: ${schema.length}`);

  const roots = schema.filter(q => q.ifProvider.length === 0);
  const dependents = schema.filter(q => q.ifProvider.length > 0);
  console.log(`Preguntas raíz (siempre visibles): ${roots.length}`);
  console.log(`Preguntas condicionales: ${dependents.length}`);

  const requiredCount = schema.filter(q => q.defaultProperties.required).length;
  console.log(`Obligatorias por defecto: ${requiredCount}`);
  console.log('─────────────────────────────────────────────\n');
}

async function wizardNewSchema() {
  const schema = [];
  let position = 1;
  let addMore = true;

  console.log('Vamos a crear el schema pregunta por pregunta.\n');
  console.log('Para cada pregunta, definís:');
  console.log('  - ID (debe coincidir con la columna "id" del sheet de Questions)');
  console.log('  - Posición en el formulario');
  console.log('  - Propiedades por defecto (visible, habilitada, requerida)');
  console.log('  - Dependencias de otras preguntas (opcional)\n');

  while (addMore) {
    console.log(`\n── Pregunta #${position} ──────────────────────────`);

    const id = await ask('ID de la pregunta (ej: exists, online_free)');
    if (!id) {
      console.log('ID vacío, saltando...');
      continue;
    }

    const pos = parseInt(await ask('Posición en el formulario', position), 10);

    console.log('\nPropiedades por defecto (estado inicial de la pregunta):');
    const visible = await askYesNo('  ¿Visible por defecto?', true);
    const enabled = await askYesNo('  ¿Habilitada por defecto?', true);
    const required = await askYesNo('  ¿Obligatoria por defecto?', true);

    const ifProvider = [];
    const hasDeps = await askYesNo('\n¿Esta pregunta depende de otra? (se muestra condicionalmente)', false);

    if (hasDeps) {
      let addMoreDeps = true;
      while (addMoreDeps) {
        console.log('\n  Definir dependencia:');
        const providerId = await ask('  ID de la pregunta "padre" (de la que depende)');

        const condType = await askChoice('  Tipo de condición:', [
          'value — se muestra cuando el padre tiene un valor específico',
          'isNotEmpty — se muestra cuando el padre no está vacío'
        ]);

        const dep = {providerId};

        if (condType.startsWith('value')) {
          const value = await ask('  Valor que debe tener el padre (ej: Yes, No, 1)');
          dep.value = value;
        } else {
          dep.isNotEmpty = true;
        }

        console.log('\n  Propiedades cuando la condición se cumple:');
        const depVisible = await askYesNo('    ¿Visible?', true);
        const depEnabled = await askYesNo('    ¿Habilitada?', true);
        const depRequired = await askYesNo('    ¿Obligatoria?', false);

        dep.properties = {
          visible: depVisible,
          enabled: depEnabled,
          required: depRequired
        };

        ifProvider.push(dep);
        addMoreDeps = await askYesNo('\n  ¿Agregar otra dependencia para esta misma pregunta?', false);
      }
    }

    const entry = {
      id,
      position: pos,
      defaultProperties: {visible, enabled, required},
      ifProvider
    };

    schema.push(entry);
    position = pos + 1;

    console.log(`\n  ✓ Pregunta "${id}" agregada (posición ${pos})`);
    addMore = await askYesNo('\n¿Agregar otra pregunta?', true);
  }

  return schema;
}

async function wizardFromExistingQuestions() {
  console.log('Ingresá los IDs de las preguntas (del sheet de Questions),');
  console.log('separados por coma. El wizard te preguntará las dependencias.\n');

  const idsRaw = await ask('IDs de preguntas (separados por coma)');
  const ids = idsRaw.split(/[\s,]+/).filter(Boolean);

  if (ids.length === 0) {
    console.log('No se ingresaron IDs.');
    return [];
  }

  console.log(`\nPreguntas: ${ids.join(', ')}\n`);

  const schema = [];
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    const position = i + 1;

    console.log(`\n── ${id} (posición ${position}) ──`);
    const hasDeps = await askYesNo(`  ¿"${id}" depende de otra pregunta?`, false);

    const ifProvider = [];
    if (hasDeps) {
      let addMoreDeps = true;
      while (addMoreDeps) {
        const availableProviders = ids.filter((qid, idx) => idx < i);
        if (availableProviders.length) {
          console.log(`    Preguntas anteriores disponibles: ${availableProviders.join(', ')}`);
        }
        const providerId = await ask('    ID del padre');
        const value = await ask('    Valor requerido del padre (ej: Yes, No)', 'Yes');
        const required = await askYesNo('    ¿Obligatoria cuando se muestra?', false);

        ifProvider.push({
          providerId,
          value,
          properties: {visible: true, enabled: true, required}
        });

        addMoreDeps = await askYesNo('    ¿Otra dependencia para esta pregunta?', false);
      }
    }

    const isRoot = ifProvider.length === 0;
    const required = isRoot ? await askYesNo(`  ¿"${id}" es obligatoria?`, true) : false;

    schema.push({
      id,
      position,
      defaultProperties: {
        visible: isRoot,
        enabled: isRoot,
        required: isRoot ? required : false
      },
      ifProvider
    });
  }

  return schema;
}

async function loadFromDb(siteId) {
  try {
    const models = require(path.resolve(__dirname, '../census/models'));
    await models.sequelize.authenticate();

    const qs = await models.QuestionSet.findOne({where: {site: siteId}});
    if (!qs) {
      console.error(`No se encontró QuestionSet para el sitio "${siteId}"`);
      process.exit(1);
    }

    console.log(`QuestionSet cargado desde DB (sitio: ${siteId}, id: ${qs.id})\n`);
    return qs.qsSchema;
  } catch (err) {
    console.error('Error conectando a la DB:', err.message);
    process.exit(1);
  }
}

async function editSchema(schema) {
  let editing = true;

  while (editing) {
    console.log('\n── Schema actual ──');
    schema.forEach((q, i) => {
      const deps = q.ifProvider.length
        ? ` ← depende de: ${q.ifProvider.map(d => d.providerId + '=' + (d.value || 'notEmpty')).join(', ')}`
        : ' (raíz)';
      const flags = [];
      if (q.defaultProperties.required) flags.push('req');
      if (!q.defaultProperties.visible) flags.push('oculta');
      console.log(`  ${i + 1}. [${q.position}] ${q.id}${deps} ${flags.length ? '(' + flags.join(',') + ')' : ''}`);
    });

    const action = await askChoice('\n¿Qué querés hacer?', [
      'Agregar pregunta',
      'Editar pregunta',
      'Eliminar pregunta',
      'Reordenar posiciones (auto)',
      'Terminar edición'
    ]);

    if (action.startsWith('Agregar')) {
      const id = await ask('ID de la nueva pregunta');
      const pos = parseInt(await ask('Posición', schema.length + 1), 10);
      const visible = await askYesNo('¿Visible por defecto?', true);
      const enabled = await askYesNo('¿Habilitada por defecto?', true);
      const required = await askYesNo('¿Obligatoria por defecto?', false);

      const ifProvider = [];
      const hasDeps = await askYesNo('¿Depende de otra pregunta?', false);
      if (hasDeps) {
        const providerId = await ask('ID del padre');
        const value = await ask('Valor requerido (ej: Yes)', 'Yes');
        const depRequired = await askYesNo('¿Obligatoria cuando se muestra?', false);
        ifProvider.push({
          providerId,
          value,
          properties: {visible: true, enabled: true, required: depRequired}
        });
      }

      schema.push({id, position: pos, defaultProperties: {visible, enabled, required}, ifProvider});
      console.log(`✓ "${id}" agregada`);

    } else if (action.startsWith('Editar')) {
      const idx = parseInt(await ask('Número de pregunta a editar'), 10) - 1;
      if (idx >= 0 && idx < schema.length) {
        const q = schema[idx];
        console.log(`\nEditando "${q.id}":`);
        q.position = parseInt(await ask('Posición', q.position), 10);
        q.defaultProperties.visible = await askYesNo('¿Visible?', q.defaultProperties.visible);
        q.defaultProperties.enabled = await askYesNo('¿Habilitada?', q.defaultProperties.enabled);
        q.defaultProperties.required = await askYesNo('¿Obligatoria?', q.defaultProperties.required);

        const editDeps = await askYesNo('¿Redefinir dependencias?', false);
        if (editDeps) {
          q.ifProvider = [];
          let addDep = await askYesNo('¿Agregar dependencia?', false);
          while (addDep) {
            const providerId = await ask('ID del padre');
            const value = await ask('Valor requerido', 'Yes');
            const depRequired = await askYesNo('¿Obligatoria cuando se muestra?', false);
            q.ifProvider.push({
              providerId,
              value,
              properties: {visible: true, enabled: true, required: depRequired}
            });
            addDep = await askYesNo('¿Otra dependencia?', false);
          }
        }
        console.log(`✓ "${q.id}" actualizada`);
      }

    } else if (action.startsWith('Eliminar')) {
      const idx = parseInt(await ask('Número de pregunta a eliminar'), 10) - 1;
      if (idx >= 0 && idx < schema.length) {
        const removed = schema.splice(idx, 1)[0];
        console.log(`✓ "${removed.id}" eliminada`);
      }

    } else if (action.startsWith('Reordenar')) {
      schema.forEach((q, i) => { q.position = i + 1; });
      console.log('✓ Posiciones reasignadas: 1, 2, 3...');

    } else {
      editing = false;
    }
  }

  return schema;
}

async function saveOutput(schema) {
  const saveChoice = await askChoice('¿Dónde guardar el resultado?', [
    'Imprimir en consola (copiar/pegar al Google Sheet)',
    'Guardar en archivo JSON',
    'Ambos'
  ]);

  if (saveChoice.startsWith('Imprimir') || saveChoice.startsWith('Ambos')) {
    printSchema(schema);
  }

  if (saveChoice.startsWith('Guardar') || saveChoice.startsWith('Ambos')) {
    const defaultFile = 'questionset-schema-output.json';
    const filePath = await ask('Ruta del archivo', defaultFile);
    const resolved = path.resolve(filePath);
    fs.writeFileSync(resolved, JSON.stringify(schema, null, 2) + '\n');
    console.log(`✓ Guardado en: ${resolved}`);
  }

  console.log('\n── Instrucciones ──');
  console.log('1. Copiá el JSON generado');
  console.log('2. Pegalo en la celda "value" de la fila "question_set_schema"');
  console.log('   en la Pestaña 1 del Google Sheet del QuestionSet');
  console.log('3. Recargá los Datasets desde el admin para que tome efecto\n');
}

async function main() {
  const args = process.argv.slice(2);

  printHeader();

  let schema;

  if (args[0] === '--from-db') {
    const siteId = args[1] || 'argentina';
    schema = await loadFromDb(siteId);
    printSummary(schema);

    const edit = await askYesNo('¿Querés editar este schema?', false);
    if (edit) {
      schema = await editSchema(schema);
    }
  } else if (args[0] === '--from-json') {
    const filePath = args[1];
    if (!filePath || !fs.existsSync(filePath)) {
      console.error('Archivo no encontrado:', filePath);
      process.exit(1);
    }
    schema = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    console.log(`Schema cargado desde ${filePath} (${schema.length} preguntas)\n`);
    printSummary(schema);

    const edit = await askYesNo('¿Querés editar este schema?', false);
    if (edit) {
      schema = await editSchema(schema);
    }
  } else {
    const mode = await askChoice('¿Cómo querés crear el schema?', [
      'Paso a paso (definir cada pregunta desde cero)',
      'Lista de IDs (ingresás los IDs y definís dependencias)',
      'Desde la DB (cargar schema existente y editar)'
    ]);

    if (mode.startsWith('Paso a paso')) {
      schema = await wizardNewSchema();
    } else if (mode.startsWith('Lista')) {
      schema = await wizardFromExistingQuestions();
    } else {
      const siteId = await ask('ID del sitio', 'argentina');
      schema = await loadFromDb(siteId);
      printSummary(schema);
      schema = await editSchema(schema);
    }
  }

  printSummary(schema);
  await saveOutput(schema);

  rl.close();
  process.exit(0);
}

main().catch(err => {
  console.error('Error:', err);
  rl.close();
  process.exit(1);
});
