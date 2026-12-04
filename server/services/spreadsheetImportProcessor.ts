import { bumpClubKpiEpoch } from '../cache/redis.ts';
import { withTransaction } from '../db/pool.ts';
import { enqueueKpiRecalculationJob, type SpreadsheetImportJobData } from '../queues/bullmq.ts';
import {
  createAthlete,
  findAthleteByExternalCode,
} from '../repositories/athletesRepository.ts';
import { insertAuditLog } from '../repositories/auditRepository.ts';
import { insertBioimpedanceWithClient } from '../repositories/bioimpedanceRepository.ts';
import { createGrowthAssessment } from '../repositories/growthRepository.ts';
import {
  finalizeBatch,
  insertBatchRowError,
  markBatchProcessing,
} from '../repositories/importsRepository.ts';
import { createMatchScout } from '../repositories/scoutRepository.ts';
import type {
  DominantFoot,
  GrowthRecordType,
  ImportStatus,
  MatchContext,
  MatchOutcome,
  MatchPhase,
  TacticalPosition,
} from '../types/domain.ts';
import {
  createAthleteSchema,
  createBioimpedanceSchema,
  createGrowthSchema,
  createMatchScoutSchema,
} from '../validators/schemas.ts';
import {
  parseBooleanCell,
  parseDateCell,
  parseNullableInt,
  parseNullableNumber,
  parseSpreadsheetBuffer,
  pickCell,
  type ParsedSpreadsheetRow,
} from '../workers/spreadsheetParser.ts';

function mapGrowthRecordType(raw: string | null): GrowthRecordType {
  const val = (raw ?? '').trim().toLowerCase();
  if (val.includes('escan')) return 'escanometria_mmii';
  if (val.includes('ossea') || val.includes('óssea')) return 'idade_ossea';
  if (val.includes('tanner') || val.includes('matur')) return 'maturacao_tanner';
  if (val.includes('consol')) return 'consolidado';
  return 'antropometria';
}

function mapMatchContext(raw: string | null): MatchContext {
  const val = (raw ?? '').trim().toLowerCase();
  if (val.includes('intern')) return 'interno';
  if (val.includes('amist')) return 'amistoso';
  if (val.includes('selec') || val.includes('seleç')) return 'selecao';
  return 'competicao';
}

function mapMatchPhase(raw: string | null): MatchPhase {
  const val = (raw ?? '').trim().toLowerCase();
  if (val.includes('oitav')) return 'oitavas';
  if (val.includes('quart')) return 'quartas';
  if (val.includes('semi')) return 'semifinais';
  if (val.includes('final')) return 'finais';
  if (val.includes('unic') || val.includes('únic')) return 'jogo_unico';
  if (val.includes('amist')) return 'amistoso';
  if (val.includes('grup')) return 'fase_grupos';
  return 'outro';
}

function mapMatchOutcome(raw: string | null): MatchOutcome | null {
  if (!raw) return null;
  const val = raw.trim().toUpperCase();
  if (val === 'V' || val === 'W' || val.startsWith('VIT')) return 'V';
  if (val === 'E' || val === 'D_EMP' || val.startsWith('EMP')) return 'E';
  if (val === 'D' || val === 'L' || val.startsWith('DER')) return 'D';
  if (val === 'WO' || val === 'W.O.' || val === 'W.O') return 'WO';
  return null;
}

function mapDominantFoot(raw: string | null): DominantFoot {
  const val = (raw ?? '').trim().toLowerCase();
  if (val.includes('esq') || val.includes('canh')) return 'esquerdo';
  if (val.includes('ambi')) return 'ambidestro';
  return 'direito';
}

async function processSingleRow(
  jobData: SpreadsheetImportJobData,
  row: ParsedSpreadsheetRow,
): Promise<{ athleteId: string }> {
  const externalCode = pickCell(row.normalized, [
    'external_code',
    'codigo_atleta',
    'cod_atleta',
    'codigo_externo',
    'matricula',
    'id_atleta',
    'athlete_code',
  ]);
  if (!externalCode) {
    throw new Error('Coluna external_code / codigo_atleta obrigatória não informada.');
  }

  return withTransaction(async (client) => {
    if (jobData.importType === 'cadastro_atletas') {
      const existing = await findAthleteByExternalCode(jobData.clubId, externalCode, client);
      if (existing) {
        throw new Error(`Atleta com código '${externalCode}' já está cadastrado no clube.`);
      }

      const fullName = pickCell(row.normalized, ['full_name', 'nome_completo', 'nome', 'atleta']);
      const birthDate = parseDateCell(
        pickCell(row.normalized, ['birth_date', 'data_nascimento', 'nascimento']),
      );
      const primaryPosition = (
        pickCell(row.normalized, ['primary_position', 'posicao_principal', 'posicao']) ?? 'CA'
      ).toUpperCase() as TacticalPosition;
      const secondaryRaw = pickCell(row.normalized, ['secondary_position', 'posicao_secundaria']);
      const secondaryPosition = secondaryRaw
        ? (secondaryRaw.toUpperCase() as TacticalPosition)
        : null;

      const payload = createAthleteSchema.parse({
        externalCode,
        fullName,
        shirtName: pickCell(row.normalized, ['shirt_name', 'nome_camisa', 'apelido']),
        jerseyNumber: parseNullableInt(pickCell(row.normalized, ['jersey_number', 'numero', 'camisa'])),
        birthDate,
        nationality: pickCell(row.normalized, ['nationality', 'nacionalidade']) ?? 'Brasil',
        dominantFoot: mapDominantFoot(pickCell(row.normalized, ['dominant_foot', 'pe_dominante'])),
        primaryPosition,
        secondaryPosition:
          secondaryPosition && secondaryPosition !== primaryPosition ? secondaryPosition : null,
        bondType: pickCell(row.normalized, ['bond_type', 'vinculo', 'tipo_vinculo']),
        contractEndDate: parseDateCell(
          pickCell(row.normalized, ['contract_end_date', 'fim_contrato']),
        ),
      });

      const created = await createAthlete(
        {
          ...payload,
          clubId: jobData.clubId,
          createdByUserId: jobData.uploadedByUserId,
        },
        client,
      );

      return { athleteId: created.id };
    }

    const athlete = await findAthleteByExternalCode(jobData.clubId, externalCode, client);
    if (!athlete) {
      throw new Error(`Atleta com código '${externalCode}' não encontrado no clube.`);
    }

    if (jobData.importType === 'scout_partidas') {
      const matchDate = parseDateCell(
        pickCell(row.normalized, ['match_date', 'data_partida', 'data']),
      );
      if (!matchDate) {
        throw new Error('Data da partida (match_date / data_partida) inválida ou ausente.');
      }

      const rawIsWo = parseBooleanCell(pickCell(row.normalized, ['is_wo', 'wo']));
      const outcome = mapMatchOutcome(
        pickCell(row.normalized, ['match_result', 'resultado', 'placar_resultado']),
      );
      const isWo = rawIsWo || outcome === 'WO';
      const rawAggCount =
        parseNullableInt(
          pickCell(row.normalized, ['aggregated_match_count', 'qtd_partidas_agregadas', 'partidas']),
        ) ?? 1;
      const isAggregated =
        parseBooleanCell(pickCell(row.normalized, ['is_aggregated', 'agregado'])) ||
        rawAggCount >= 2;

      const phase = mapMatchPhase(pickCell(row.normalized, ['match_phase', 'fase']));
      const isKnockout =
        parseBooleanCell(pickCell(row.normalized, ['is_knockout', 'mata_mata'])) ||
        ['oitavas', 'quartas', 'semifinais', 'finais'].includes(phase);

      const payload = createMatchScoutSchema.parse({
        categoryId: athlete.primaryCategoryId,
        teamPlayedName:
          pickCell(row.normalized, ['team_played_name', 'equipe', 'clube_atuado']) ?? 'Base',
        matchDate,
        seasonYear:
          parseNullableInt(pickCell(row.normalized, ['season_year', 'temporada', 'ano'])) ??
          Number(matchDate.slice(0, 4)),
        competitionName:
          pickCell(row.normalized, ['competition_name', 'competicao', 'torneio']) ?? 'Competição',
        matchContext: mapMatchContext(pickCell(row.normalized, ['match_context', 'contexto'])),
        matchPhase: phase,
        isKnockout,
        opponentName:
          pickCell(row.normalized, ['opponent_name', 'adversario', 'oponente']) ?? 'Adversário',
        goalsFor: parseNullableInt(pickCell(row.normalized, ['goals_for', 'gols_pro', 'gp'])),
        goalsAgainst: parseNullableInt(
          pickCell(row.normalized, ['goals_against', 'gols_contra', 'gc']),
        ),
        matchResult: isWo ? 'WO' : outcome,
        isAggregated,
        aggregatedMatchCount: isAggregated ? Math.max(2, rawAggCount) : 1,
        isWo,
        woReason: pickCell(row.normalized, ['wo_reason', 'motivo_wo']),
        minutesPlayed: isWo
          ? 0
          : (parseNullableInt(pickCell(row.normalized, ['minutes_played', 'minutos'])) ?? 0),
        isStarter: parseBooleanCell(pickCell(row.normalized, ['is_starter', 'titular']), true),
        positionPlayed: (pickCell(row.normalized, ['position_played', 'posicao'])?.toUpperCase() ??
          null) as TacticalPosition | null,
        scoutRating: parseNullableNumber(pickCell(row.normalized, ['scout_rating', 'nota'])),
        goals: parseNullableInt(pickCell(row.normalized, ['goals', 'gols'])) ?? 0,
        assists: parseNullableInt(pickCell(row.normalized, ['assists', 'assistencias'])) ?? 0,
        xg: parseNullableNumber(pickCell(row.normalized, ['xg'])),
        xgot: parseNullableNumber(pickCell(row.normalized, ['xgot'])),
        xa: parseNullableNumber(pickCell(row.normalized, ['xa'])),
        shotsTotal:
          parseNullableInt(
            pickCell(row.normalized, ['shots_total', 'finalizacoes', 'chutes']),
          ) ?? 0,
        shotsOnTarget:
          parseNullableInt(
            pickCell(row.normalized, ['shots_on_target', 'chutes_no_gol', 'no_gol']),
          ) ?? 0,
        touches: parseNullableInt(pickCell(row.normalized, ['touches', 'toques'])),
        chancesCreated: parseNullableInt(
          pickCell(row.normalized, ['chances_created', 'chances_criadas']),
        ),
        aerialDuelsWon: parseNullableInt(
          pickCell(row.normalized, [
            'aerial_duels_won',
            'disputas_aereas_vencidas',
            'duelos_aereos_vencidos',
            'duelos_aereos',
          ]),
        ),
        defensiveActions: parseNullableInt(
          pickCell(row.normalized, ['defensive_actions', 'acoes_defensivas']),
        ),
        dribblesAttempted: parseNullableInt(
          pickCell(row.normalized, ['dribbles_attempted', 'dribles_tentados']),
        ),
        dribblesCompleted: parseNullableInt(
          pickCell(row.normalized, ['dribbles_completed', 'dribles_certos']),
        ),
        penaltyGoals: parseNullableInt(
          pickCell(row.normalized, [
            'penalty_goals',
            'gols_penalti',
            'gols_de_penalti',
            'penaltis_convertidos',
          ]),
        ),
        npxg: parseNullableNumber(
          pickCell(row.normalized, ['npxg', 'xg_sem_penaltis', 'xg_sem_penalti']),
        ),
        headedShots: parseNullableInt(
          pickCell(row.normalized, [
            'headed_shots',
            'finalizacoes_de_cabeca',
            'finalizacoes_cabeca',
            'chutes_cabeca',
          ]),
        ),
        passesCompleted: parseNullableInt(
          pickCell(row.normalized, [
            'passes_completed',
            'passes_bem_sucedidos',
            'passes_certos',
          ]),
        ),
        passesAttempted: parseNullableInt(
          pickCell(row.normalized, ['passes_attempted', 'passes_tentados', 'total_passes']),
        ),
        longPassesCompleted: parseNullableInt(
          pickCell(row.normalized, [
            'long_passes_completed',
            'passes_longos_certos',
            'lancamentos_certos',
          ]),
        ),
        longPassesAttempted: parseNullableInt(
          pickCell(row.normalized, [
            'long_passes_attempted',
            'passes_longos_tentados',
            'lancamentos_tentados',
          ]),
        ),
        lineBreakingPasses: parseNullableInt(
          pickCell(row.normalized, [
            'line_breaking_passes',
            'passes_que_quebram_linhas',
            'passes_quebram_linhas',
          ]),
        ),
        bigChancesCreated: parseNullableInt(
          pickCell(row.normalized, ['big_chances_created', 'grandes_chances_criadas']),
        ),
        crossesCompleted: parseNullableInt(
          pickCell(row.normalized, [
            'crosses_completed',
            'cruzamentos_bem_sucedidos',
            'cruzamentos_certos',
          ]),
        ),
        crossesAttempted: parseNullableInt(
          pickCell(row.normalized, ['crosses_attempted', 'cruzamentos_tentados']),
        ),
        duelsWon: parseNullableInt(
          pickCell(row.normalized, ['duels_won', 'disputas_ganhas', 'duelos_ganhos']),
        ),
        duelsAttempted: parseNullableInt(
          pickCell(row.normalized, ['duels_attempted', 'disputas_tentadas', 'duelos_tentados']),
        ),
        aerialDuelsAttempted: parseNullableInt(
          pickCell(row.normalized, [
            'aerial_duels_attempted',
            'disputas_aereas_tentadas',
            'duelos_aereos_tentados',
          ]),
        ),
        touchesInOppBox: parseNullableInt(
          pickCell(row.normalized, [
            'touches_in_opp_box',
            'toques_na_area_adversaria',
            'toques_area_adversaria',
          ]),
        ),
        dispossessed: parseNullableInt(
          pickCell(row.normalized, ['dispossessed', 'bolas_roubadas', 'perdas_de_posse']),
        ),
        foulsWon: parseNullableInt(
          pickCell(row.normalized, ['fouls_won', 'faltas_sofridas']),
        ),
        penaltiesWon: parseNullableInt(
          pickCell(row.normalized, ['penalties_won', 'penaltis_sofridos']),
        ),
        tackles: parseNullableInt(
          pickCell(row.normalized, ['tackles', 'desarmes']),
        ),
        interceptions: parseNullableInt(
          pickCell(row.normalized, ['interceptions', 'intercepcoes', 'interceptacoes']),
        ),
        shotsBlocked: parseNullableInt(
          pickCell(row.normalized, ['shots_blocked', 'chutes_bloqueados']),
        ),
        foulsCommitted: parseNullableInt(
          pickCell(row.normalized, ['fouls_committed', 'faltas', 'faltas_cometidas']),
        ),
        ballRecoveries: parseNullableInt(
          pickCell(row.normalized, [
            'ball_recoveries',
            'recup_posse_de_bola',
            'recuperacoes_posse',
            'posse_recuperada',
          ]),
        ),
        recoveriesFinalThird: parseNullableInt(
          pickCell(row.normalized, [
            'recoveries_final_third',
            'posse_recuperada_no_terco_final',
            'posse_terco_final',
          ]),
        ),
        dribbledPast: parseNullableInt(
          pickCell(row.normalized, ['dribbled_past', 'dribles_sofridos']),
        ),
        clearances: parseNullableInt(
          pickCell(row.normalized, ['clearances', 'bolas_afastadas', 'cortes']),
        ),
        cleanSheets: parseNullableInt(
          pickCell(row.normalized, ['clean_sheets', 'jogos_sem_sofrer_gols', 'clean_sheet']),
        ),
        goalsConceded: parseNullableInt(
          pickCell(row.normalized, ['goals_conceded', 'gols_sofridos_em_campo', 'gols_sofridos']),
        ),
        xgConceded: parseNullableNumber(
          pickCell(row.normalized, [
            'xg_conceded',
            'xg_contra_enquanto_em_campo',
            'xg_contra',
          ]),
        ),
        yellowCards: parseNullableInt(
          pickCell(row.normalized, ['yellow_cards', 'cartoes_amarelos']),
        ),
        redCards: parseNullableInt(
          pickCell(row.normalized, ['red_cards', 'cartoes_vermelhos']),
        ),
        notes: pickCell(row.normalized, ['notes', 'observacoes']),
      });

      await createMatchScout(
        {
          ...payload,
          athleteId: athlete.id,
          clubId: jobData.clubId,
          sourceImportBatchId: jobData.batchId,
          recordedByUserId: jobData.uploadedByUserId,
        },
        client,
      );

      return { athleteId: athlete.id };
    }

    if (jobData.importType === 'crescimento_biometria') {
      const payload = createGrowthSchema.parse({
        recordType: mapGrowthRecordType(
          pickCell(row.normalized, ['record_type', 'tipo_registro', 'tipo_exame']),
        ),
        assessedAt: parseDateCell(
          pickCell(row.normalized, ['assessed_at', 'data_medicao', 'data']),
        ),
        ageChronologicalYears: parseNullableNumber(
          pickCell(row.normalized, ['age_chronological_years', 'idade_cronologica']),
        ),
        heightCm: parseNullableNumber(
          pickCell(row.normalized, ['height_cm', 'estatura_cm', 'altura_cm']),
        ),
        weightKg: parseNullableNumber(
          pickCell(row.normalized, ['weight_kg', 'peso_kg', 'peso']),
        ),
        tannerStage: parseNullableInt(
          pickCell(row.normalized, ['tanner_stage', 'estagio_tanner', 'tanner']),
        ),
        responsibleProfessional: pickCell(row.normalized, [
          'responsible_professional',
          'profissional_responsavel',
          'responsavel',
        ]),
        escanometriaMidCm: parseNullableNumber(
          pickCell(row.normalized, ['escanometria_mid_cm', 'mid_cm']),
        ),
        escanometriaMieCm: parseNullableNumber(
          pickCell(row.normalized, ['escanometria_mie_cm', 'mie_cm']),
        ),
        boneAgeMethod: pickCell(row.normalized, ['bone_age_method', 'metodo_idade_ossea']),
        boneAgeMinYears: parseNullableNumber(
          pickCell(row.normalized, ['bone_age_min_years', 'idade_ossea_min']),
        ),
        boneAgeMaxYears: parseNullableNumber(
          pickCell(row.normalized, ['bone_age_max_years', 'idade_ossea_max']),
        ),
        notes: pickCell(row.normalized, ['notes', 'observacoes']),
      });

      await createGrowthAssessment(
        {
          ...payload,
          athleteId: athlete.id,
          clubId: jobData.clubId,
          sourceImportBatchId: jobData.batchId,
          recordedByUserId: jobData.uploadedByUserId,
        },
        client,
      );

      return { athleteId: athlete.id };
    }

    if (jobData.importType === 'bioimpedancia') {
      const assessedAtRaw = pickCell(row.normalized, ['assessed_at', 'data_exame', 'data']);
      const assessedDate = parseDateCell(assessedAtRaw);
      if (!assessedDate) {
        throw new Error('Data do exame de bioimpedância ausente ou inválida.');
      }

      const payload = createBioimpedanceSchema.parse({
        assessedAt: `${assessedDate}T12:00:00Z`,
        equipmentName:
          pickCell(row.normalized, ['equipment_name', 'equipamento']) ?? 'InBody',
        fastingHours: parseNullableInt(pickCell(row.normalized, ['fasting_hours', 'jejum_horas'])),
        hydrationProtocol: pickCell(row.normalized, ['hydration_protocol', 'protocolo_hidratacao']),
        weightKg: parseNullableNumber(pickCell(row.normalized, ['weight_kg', 'peso_kg'])),
        bodyFatPct: parseNullableNumber(pickCell(row.normalized, ['body_fat_pct', 'gordura_pct'])),
        skeletalMuscleMassKg: parseNullableNumber(
          pickCell(row.normalized, ['skeletal_muscle_mass_kg', 'mme_kg']),
        ),
        fatFreeMassKg: parseNullableNumber(
          pickCell(row.normalized, ['fat_free_mass_kg', 'massa_magra_kg']),
        ),
        totalBodyWaterLiters: parseNullableNumber(
          pickCell(row.normalized, ['total_body_water_liters', 'agua_total_l']),
        ),
        totalBodyWaterPct: parseNullableNumber(
          pickCell(row.normalized, ['total_body_water_pct', 'agua_total_pct']),
        ),
        segmentalSymmetryPct: parseNullableNumber(
          pickCell(row.normalized, ['segmental_symmetry_pct', 'simetria_pct']),
        ),
        basalMetabolicRateKcal: parseNullableInt(
          pickCell(row.normalized, ['basal_metabolic_rate_kcal', 'tmb_kcal']),
        ),
        notes: pickCell(row.normalized, ['notes', 'observacoes']),
        segmental: {
          midLeanKg: parseNullableNumber(pickCell(row.normalized, ['mid_lean_kg'])),
          mieLeanKg: parseNullableNumber(pickCell(row.normalized, ['mie_lean_kg'])),
          msdLeanKg: parseNullableNumber(pickCell(row.normalized, ['msd_lean_kg'])),
          mseLeanKg: parseNullableNumber(pickCell(row.normalized, ['mse_lean_kg'])),
          troncoLeanKg: parseNullableNumber(pickCell(row.normalized, ['tronco_lean_kg'])),
          midFatPct: parseNullableNumber(pickCell(row.normalized, ['mid_fat_pct'])),
          mieFatPct: parseNullableNumber(pickCell(row.normalized, ['mie_fat_pct'])),
          msdFatPct: parseNullableNumber(pickCell(row.normalized, ['msd_fat_pct'])),
          mseFatPct: parseNullableNumber(pickCell(row.normalized, ['mse_fat_pct'])),
          troncoFatPct: parseNullableNumber(pickCell(row.normalized, ['tronco_fat_pct'])),
        },
      });

      await insertBioimpedanceWithClient(
        {
          ...payload,
          segmental: {
            midLeanKg: payload.segmental.midLeanKg,
            mieLeanKg: payload.segmental.mieLeanKg,
            msdLeanKg: payload.segmental.msdLeanKg,
            mseLeanKg: payload.segmental.mseLeanKg,
            troncoLeanKg: payload.segmental.troncoLeanKg,
            midFatPct: payload.segmental.midFatPct ?? null,
            mieFatPct: payload.segmental.mieFatPct ?? null,
            msdFatPct: payload.segmental.msdFatPct ?? null,
            mseFatPct: payload.segmental.mseFatPct ?? null,
            troncoFatPct: payload.segmental.troncoFatPct ?? null,
          },
          athleteId: athlete.id,
          clubId: jobData.clubId,
          sourceImportBatchId: jobData.batchId,
          recordedByUserId: jobData.uploadedByUserId,
        },
        client,
      );

      return { athleteId: athlete.id };
    }

    throw new Error(`Tipo de importação '${jobData.importType}' não suportado.`);
  });
}

export async function processSpreadsheetImportJob(
  data: SpreadsheetImportJobData,
  options?: { throwOnParseFailure?: boolean },
): Promise<ImportStatus> {
  const buffer = Buffer.from(data.fileBase64, 'base64');

  let rows: ParsedSpreadsheetRow[];
  try {
    rows = await parseSpreadsheetBuffer(buffer, data.originalFilename);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Falha ao ler planilha.';
    await finalizeBatch({
      batchId: data.batchId,
      status: 'falhou',
      totalRows: 0,
      processedRows: 0,
      insertedRows: 0,
      updatedRows: 0,
      errorRows: 1,
      summaryJson: { fatalError: msg },
    });
    await insertBatchRowError({
      batchId: data.batchId,
      rowNumber: 1,
      rawPayload: { originalFilename: data.originalFilename },
      errorCode: 'PARSE_ERROR',
      errorMessage: msg.slice(0, 1000),
    }).catch(() => undefined);

    if (options?.throwOnParseFailure) {
      throw err;
    }
    return 'falhou';
  }

  if (rows.length === 0) {
    const emptyMsg = 'Planilha sem linhas de dados após o cabeçalho.';
    await finalizeBatch({
      batchId: data.batchId,
      status: 'falhou',
      totalRows: 0,
      processedRows: 0,
      insertedRows: 0,
      updatedRows: 0,
      errorRows: 1,
      summaryJson: { fatalError: emptyMsg },
    });
    await insertBatchRowError({
      batchId: data.batchId,
      rowNumber: 1,
      rawPayload: { originalFilename: data.originalFilename },
      errorCode: 'EMPTY_SPREADSHEET',
      errorMessage: emptyMsg,
    }).catch(() => undefined);
    return 'falhou';
  }

  await markBatchProcessing(data.batchId, rows.length);

  let insertedRows = 0;
  let errorRows = 0;
  const affectedAthleteIds = new Set<string>();

  for (const row of rows) {
    try {
      const res = await processSingleRow(data, row);
      insertedRows += 1;
      affectedAthleteIds.add(res.athleteId);
    } catch (err) {
      errorRows += 1;
      const errMsg = err instanceof Error ? err.message : 'Erro desconhecido ao processar linha.';
      await insertBatchRowError({
        batchId: data.batchId,
        rowNumber: row.rowNumber,
        rawPayload: row.raw,
        errorCode: 'ROW_IMPORT_ERROR',
        errorMessage: errMsg.slice(0, 1000),
      });
    }
  }

  let finalStatus: ImportStatus = 'concluido';
  if (insertedRows === 0 && errorRows > 0) {
    finalStatus = 'falhou';
  } else if (errorRows > 0) {
    finalStatus = 'concluido_com_erros';
  }

  await finalizeBatch({
    batchId: data.batchId,
    status: finalStatus,
    totalRows: rows.length,
    processedRows: rows.length,
    insertedRows,
    updatedRows: 0,
    errorRows,
    summaryJson: {
      affectedAthleteCount: affectedAthleteIds.size,
      importType: data.importType,
    },
  });

  await bumpClubKpiEpoch(data.clubId);

  if (affectedAthleteIds.size > 0) {
    await enqueueKpiRecalculationJob({
      clubId: data.clubId,
      athleteIds: Array.from(affectedAthleteIds),
      reason: `import_batch:${data.batchId}`,
      triggeredByUserId: data.uploadedByUserId,
    }).catch(() => null);
  }

  await insertAuditLog({
    clubId: data.clubId,
    actorUserId: data.uploadedByUserId,
    action: 'IMPORT',
    resourceTable: 'import_batches',
    resourceId: data.batchId,
    sensitiveHealthAccess: data.importType === 'bioimpedancia',
    requestId: data.requestId ?? null,
    changesJson: {
      importType: data.importType,
      status: finalStatus,
      totalRows: rows.length,
      insertedRows,
      errorRows,
    },
  }).catch(() => undefined);

  return finalStatus;
}
