import { randomInt, randomUUID } from 'node:crypto';
import {
  characterSchemaFor,
  sheetSchemaFor,
  type Campaign,
  type CampaignSummary,
  type ChatMessage,
  type Character,
  type GameSystem,
  type Member,
  type Role,
  type RollRecord,
  type Scene,
  type Sheet,
  type SheetData,
  type SheetSystem,
  type Token,
  type User,
} from '@ucop/shared';
import { db, FOR_UPDATE, type Queryable } from './db';

const now = () => new Date().toISOString();

// ---------------------------------------------------------------------------
// Linhas do banco
// ---------------------------------------------------------------------------
interface UserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  created_at: string;
}
interface CampaignRow {
  id: string;
  name: string;
  owner_id: string;
  invite_code: string;
  active_scene_id: string | null;
  system: GameSystem;
  determination: number;
  players_move_own_only: number;
  created_at: string;
}
interface MemberRow {
  campaign_id: string;
  user_id: string;
  role: Role;
  joined_at: string;
  name: string;
}
interface SceneRow {
  id: string;
  campaign_id: string;
  name: string;
  background_url: string | null;
  grid_size: number;
  width: number;
  height: number;
  created_at: string;
}
interface TokenRow {
  id: string;
  scene_id: string;
  name: string;
  x: number;
  y: number;
  size: number;
  color: string;
  image_url: string | null;
  owner_id: string | null;
  hidden: number;
  sheet_id: string | null;
  created_at: string;
}
interface SheetRow {
  id: string;
  campaign_id: string;
  owner_id: string | null;
  system: SheetSystem;
  name: string;
  data: string;
  created_at: string;
  updated_at: string;
}
interface CharacterRow {
  id: string;
  user_id: string;
  system: GameSystem;
  name: string;
  data: string;
  rev: number;
  created_at: string;
  updated_at: string;
}
interface RollRow {
  id: string;
  campaign_id: string;
  user_id: string;
  user_name: string;
  label: string;
  secret: number;
  detail: string;
  created_at: string;
}

interface MessageRow {
  id: string;
  campaign_id: string;
  user_id: string;
  user_name: string;
  text: string;
  created_at: string;
}

const toMessage = (r: MessageRow): ChatMessage => ({
  id: r.id,
  campaignId: r.campaign_id,
  userId: r.user_id,
  userName: r.user_name,
  text: r.text,
  createdAt: r.created_at,
});

const toUser = (r: UserRow): User => ({
  id: r.id,
  name: r.name,
  email: r.email,
  createdAt: r.created_at,
});

export function toCampaign(r: CampaignRow, role: Role): Campaign {
  return {
    id: r.id,
    name: r.name,
    ownerId: r.owner_id,
    activeSceneId: r.active_scene_id,
    ...(role === 'gm' ? { inviteCode: r.invite_code } : {}),
    system: r.system,
    determination: r.determination === 1,
    playersMoveOwnOnly: r.players_move_own_only !== 0,
    createdAt: r.created_at,
  };
}

const toMember = (r: MemberRow): Member => ({
  campaignId: r.campaign_id,
  userId: r.user_id,
  name: r.name,
  role: r.role,
  joinedAt: r.joined_at,
});

const toScene = (r: SceneRow): Scene => ({
  id: r.id,
  campaignId: r.campaign_id,
  name: r.name,
  backgroundUrl: r.background_url,
  gridSize: r.grid_size,
  width: r.width,
  height: r.height,
  createdAt: r.created_at,
});

const toToken = (r: TokenRow): Token => ({
  id: r.id,
  sceneId: r.scene_id,
  name: r.name,
  x: r.x,
  y: r.y,
  size: r.size,
  color: r.color,
  imageUrl: r.image_url,
  ownerId: r.owner_id,
  hidden: r.hidden === 1,
  sheetId: r.sheet_id,
});

const toSheet = (r: SheetRow): Sheet => ({
  id: r.id,
  campaignId: r.campaign_id,
  ownerId: r.owner_id,
  system: r.system,
  name: r.name,
  // Normaliza dados antigos/incompletos com os padrões atuais do schema.
  data: sheetSchemaFor(r.system).parse(JSON.parse(r.data)),
  updatedAt: r.updated_at,
});

const toCharacter = (r: CharacterRow): Character => ({
  id: r.id,
  system: r.system,
  name: r.name,
  data: characterSchemaFor(r.system).parse(JSON.parse(r.data)),
  rev: r.rev,
  updatedAt: r.updated_at,
});

const toRoll = (r: RollRow): RollRecord => ({
  id: r.id,
  campaignId: r.campaign_id,
  userId: r.user_id,
  userName: r.user_name,
  label: r.label,
  secret: r.secret === 1,
  createdAt: r.created_at,
  detail: JSON.parse(r.detail) as RollRecord['detail'],
});

// ---------------------------------------------------------------------------
// Usuários
// ---------------------------------------------------------------------------
export const users = {
  async findById(id: string): Promise<User | undefined> {
    const row = await db.get<UserRow>('SELECT * FROM users WHERE id = ?', [id]);
    return row && toUser(row);
  },
  async findAuthByEmail(email: string): Promise<{ user: User; passwordHash: string } | undefined> {
    const row = await db.get<UserRow>('SELECT * FROM users WHERE email = ?', [email]);
    return row && { user: toUser(row), passwordHash: row.password_hash };
  },
  /** undefined se o e-mail já tem conta. */
  async create(input: { name: string; email: string; passwordHash: string }): Promise<User | undefined> {
    const row = await db.get<UserRow>(
      `INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (email) DO NOTHING RETURNING *`,
      [randomUUID(), input.email, input.name, input.passwordHash, now()],
    );
    return row && toUser(row);
  },
};

/** "coluna = ?" só das colunas informadas: duas mudanças simultâneas em colunas diferentes não se apagam. */
function assignments(values: Record<string, string | number | null | undefined>): { sql: string; params: (string | number | null)[] } {
  const entries = Object.entries(values).filter((e): e is [string, string | number | null] => e[1] !== undefined);
  return { sql: entries.map(([column]) => `${column} = ?`).join(', '), params: entries.map((e) => e[1]) };
}
const flag = (value: boolean | undefined) => (value === undefined ? undefined : value ? 1 : 0);

// ---------------------------------------------------------------------------
// Campanhas e membros
// ---------------------------------------------------------------------------
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem 0/O/1/I

async function generateInviteCode(): Promise<string> {
  for (;;) {
    let code = '';
    for (let i = 0; i < 6; i++) code += INVITE_ALPHABET[randomInt(INVITE_ALPHABET.length)];
    if (!(await db.get('SELECT 1 AS found FROM campaigns WHERE invite_code = ?', [code]))) return code;
  }
}

export const campaigns = {
  findRow(id: string): Promise<CampaignRow | undefined> {
    return db.get('SELECT * FROM campaigns WHERE id = ?', [id]);
  },
  findRowByInvite(code: string): Promise<CampaignRow | undefined> {
    return db.get('SELECT * FROM campaigns WHERE invite_code = ?', [code]);
  },
  async listForUser(userId: string): Promise<CampaignSummary[]> {
    const rows = await db.all<CampaignRow & { role: Role; member_count: number }>(
      `SELECT c.*, m.role AS role,
              (SELECT CAST(COUNT(*) AS INTEGER) FROM members mm WHERE mm.campaign_id = c.id) AS member_count
         FROM campaigns c
         JOIN members m ON m.campaign_id = c.id AND m.user_id = ?
        ORDER BY c.created_at DESC`,
      [userId],
    );
    return rows.map((r) => ({ ...toCampaign(r, r.role), role: r.role, memberCount: r.member_count }));
  },
  async create(input: { name: string; system: GameSystem; determination: boolean }, ownerId: string): Promise<CampaignRow> {
    const inviteCode = await generateInviteCode();
    return db.tx(async (q) => {
      const row = (await q.get<CampaignRow>(
        `INSERT INTO campaigns (id, name, owner_id, invite_code, active_scene_id, system, determination, created_at)
         VALUES (?, ?, ?, ?, NULL, ?, ?, ?) RETURNING *`,
        [randomUUID(), input.name, ownerId, inviteCode, input.system, input.determination ? 1 : 0, now()],
      ))!;
      await members.add(row.id, ownerId, 'gm', q);
      return row;
    });
  },
  async update(
    id: string,
    patch: { name?: string; system?: GameSystem; determination?: boolean; playersMoveOwnOnly?: boolean },
  ): Promise<CampaignRow> {
    const set = assignments({
      name: patch.name,
      system: patch.system,
      determination: flag(patch.determination),
      players_move_own_only: flag(patch.playersMoveOwnOnly),
    });
    if (!set.sql) return (await campaigns.findRow(id))!;
    return (await db.get<CampaignRow>(`UPDATE campaigns SET ${set.sql} WHERE id = ? RETURNING *`, [...set.params, id]))!;
  },
  async setActiveScene(campaignId: string, sceneId: string | null): Promise<void> {
    await db.run('UPDATE campaigns SET active_scene_id = ? WHERE id = ?', [sceneId, campaignId]);
  },
};

export const members = {
  async get(campaignId: string, userId: string): Promise<Member | undefined> {
    const row = await db.get<MemberRow>(
      `SELECT m.*, u.name AS name FROM members m JOIN users u ON u.id = m.user_id
        WHERE m.campaign_id = ? AND m.user_id = ?`,
      [campaignId, userId],
    );
    return row && toMember(row);
  },
  async list(campaignId: string): Promise<Member[]> {
    const rows = await db.all<MemberRow>(
      `SELECT m.*, u.name AS name FROM members m JOIN users u ON u.id = m.user_id
        WHERE m.campaign_id = ? ORDER BY CASE m.role WHEN 'gm' THEN 0 ELSE 1 END, LOWER(u.name)`,
      [campaignId],
    );
    return rows.map(toMember);
  },
  /** true se a pessoa entrou agora; false se já participava. */
  async add(campaignId: string, userId: string, role: Role, q: Queryable = db): Promise<boolean> {
    const added = await q.run(
      'INSERT INTO members (campaign_id, user_id, role, joined_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING',
      [campaignId, userId, role, now()],
    );
    return added > 0;
  },
};

// ---------------------------------------------------------------------------
// Cenas
// ---------------------------------------------------------------------------
export const scenes = {
  async get(id: string): Promise<Scene | undefined> {
    const row = await db.get<SceneRow>('SELECT * FROM scenes WHERE id = ?', [id]);
    return row && toScene(row);
  },
  async list(campaignId: string): Promise<Scene[]> {
    const rows = await db.all<SceneRow>('SELECT * FROM scenes WHERE campaign_id = ? ORDER BY created_at', [campaignId]);
    return rows.map(toScene);
  },
  async create(
    campaignId: string,
    input: { name: string; gridSize: number; width: number; height: number; backgroundUrl?: string | null },
  ): Promise<Scene> {
    const row = await db.get<SceneRow>(
      `INSERT INTO scenes (id, campaign_id, name, background_url, grid_size, width, height, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
      [randomUUID(), campaignId, input.name, input.backgroundUrl ?? null, input.gridSize, input.width, input.height, now()],
    );
    return toScene(row!);
  },
  async update(scene: Scene): Promise<Scene> {
    await db.run('UPDATE scenes SET name = ?, background_url = ?, grid_size = ?, width = ?, height = ? WHERE id = ?', [
      scene.name,
      scene.backgroundUrl,
      scene.gridSize,
      scene.width,
      scene.height,
      scene.id,
    ]);
    return scene;
  },
  async delete(id: string): Promise<void> {
    await db.run('DELETE FROM scenes WHERE id = ?', [id]);
  },
};

// ---------------------------------------------------------------------------
// Tokens
// ---------------------------------------------------------------------------
export const tokens = {
  async get(id: string): Promise<Token | undefined> {
    const row = await db.get<TokenRow>('SELECT * FROM tokens WHERE id = ?', [id]);
    return row && toToken(row);
  },
  async listBySheet(sheetId: string): Promise<Token[]> {
    return (await db.all<TokenRow>('SELECT * FROM tokens WHERE sheet_id = ?', [sheetId])).map(toToken);
  },
  async listByScene(sceneId: string): Promise<Token[]> {
    return (await db.all<TokenRow>('SELECT * FROM tokens WHERE scene_id = ? ORDER BY created_at', [sceneId])).map(toToken);
  },
  async create(input: Omit<Token, 'id'>): Promise<Token> {
    const row = await db.get<TokenRow>(
      `INSERT INTO tokens (id, scene_id, name, x, y, size, color, image_url, owner_id, hidden, sheet_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
      [
        randomUUID(),
        input.sceneId,
        input.name,
        input.x,
        input.y,
        input.size,
        input.color,
        input.imageUrl,
        input.ownerId,
        input.hidden ? 1 : 0,
        input.sheetId,
        now(),
      ],
    );
    return toToken(row!);
  },
  /** Muda só os campos informados. undefined se o token já foi excluído. */
  async update(id: string, patch: Partial<Omit<Token, 'id' | 'sceneId'>>): Promise<Token | undefined> {
    const set = assignments({
      name: patch.name,
      x: patch.x,
      y: patch.y,
      size: patch.size,
      color: patch.color,
      image_url: patch.imageUrl,
      owner_id: patch.ownerId,
      hidden: flag(patch.hidden),
      sheet_id: patch.sheetId,
    });
    if (!set.sql) return tokens.get(id);
    const row = await db.get<TokenRow>(`UPDATE tokens SET ${set.sql} WHERE id = ? RETURNING *`, [...set.params, id]);
    return row && toToken(row);
  },
  async delete(id: string): Promise<void> {
    await db.run('DELETE FROM tokens WHERE id = ?', [id]);
  },
};

// ---------------------------------------------------------------------------
// Fichas
// ---------------------------------------------------------------------------
export const sheets = {
  async get(id: string): Promise<Sheet | undefined> {
    const row = await db.get<SheetRow>('SELECT * FROM sheets WHERE id = ?', [id]);
    return row && toSheet(row);
  },
  async list(campaignId: string): Promise<Sheet[]> {
    const rows = await db.all<SheetRow>(
      "SELECT * FROM sheets WHERE campaign_id = ? ORDER BY CASE system WHEN 'creature' THEN 1 ELSE 0 END, LOWER(name)",
      [campaignId],
    );
    return rows.map(toSheet);
  },
  async create(input: { campaignId: string; ownerId: string | null; system: SheetSystem; name: string; data: SheetData }): Promise<Sheet> {
    const ts = now();
    const row = await db.get<SheetRow>(
      `INSERT INTO sheets (id, campaign_id, owner_id, system, name, data, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
      [randomUUID(), input.campaignId, input.ownerId, input.system, input.name, JSON.stringify(input.data), ts, ts],
    );
    return toSheet(row!);
  },
  /**
   * Lê e regrava a ficha sem que outra mudança entre no meio (ex.: o jogador edita enquanto um
   * ritual desconta PE). Se `change` lançar um erro, nada é gravado.
   */
  change(id: string, change: (current: Sheet | undefined) => Sheet): Promise<{ before: Sheet; after: Sheet }> {
    return db.tx(async (q) => {
      const row = await q.get<SheetRow>(`SELECT * FROM sheets WHERE id = ?${FOR_UPDATE}`, [id]);
      const before = row && toSheet(row);
      const after = { ...change(before), updatedAt: now() };
      await q.run('UPDATE sheets SET name = ?, owner_id = ?, data = ?, updated_at = ? WHERE id = ?', [
        after.name,
        after.ownerId,
        JSON.stringify(after.data),
        after.updatedAt,
        id,
      ]);
      return { before: before!, after };
    });
  },
  async delete(id: string): Promise<void> {
    await db.run('DELETE FROM sheets WHERE id = ?', [id]);
  },
};

// ---------------------------------------------------------------------------
// Personagens da conta — toda consulta é filtrada pelo dono
// ---------------------------------------------------------------------------
export const characters = {
  async get(userId: string, id: string): Promise<Character | undefined> {
    const row = await db.get<CharacterRow>('SELECT * FROM characters WHERE user_id = ? AND id = ?', [userId, id]);
    return row && toCharacter(row);
  },
  async list(userId: string): Promise<Character[]> {
    const rows = await db.all<CharacterRow>('SELECT * FROM characters WHERE user_id = ? ORDER BY created_at, id', [userId]);
    return rows.map(toCharacter);
  },
  async count(userId: string): Promise<number> {
    return (await db.get<{ n: number }>('SELECT CAST(COUNT(*) AS INTEGER) AS n FROM characters WHERE user_id = ?', [userId]))!.n;
  },
  /** undefined se a pessoa já tem um personagem com este id. */
  async create(userId: string, input: { id: string; system: GameSystem; name: string; data: SheetData }): Promise<Character | undefined> {
    const ts = now();
    const row = await db.get<CharacterRow>(
      `INSERT INTO characters (id, user_id, system, name, data, rev, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?) ON CONFLICT DO NOTHING RETURNING *`,
      [input.id, userId, input.system, input.name, JSON.stringify(input.data), ts, ts],
    );
    return row && toCharacter(row);
  },
  /** Grava por cima da versão `next.rev`. undefined se ela já não é a atual. */
  async update(userId: string, next: Character): Promise<Character | undefined> {
    const row = await db.get<CharacterRow>(
      `UPDATE characters SET name = ?, data = ?, rev = rev + 1, updated_at = ?
        WHERE user_id = ? AND id = ? AND rev = ? RETURNING *`,
      [next.name, JSON.stringify(next.data), now(), userId, next.id, next.rev],
    );
    return row && toCharacter(row);
  },
  async delete(userId: string, id: string): Promise<void> {
    await db.run('DELETE FROM characters WHERE user_id = ? AND id = ?', [userId, id]);
  },
};

// ---------------------------------------------------------------------------
// Rolagens (histórico curto por campanha)
// ---------------------------------------------------------------------------
const ROLL_HISTORY = 100;

export const rolls = {
  async add(roll: RollRecord): Promise<void> {
    await db.run(
      `INSERT INTO rolls (id, campaign_id, user_id, user_name, label, secret, detail, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [roll.id, roll.campaignId, roll.userId, roll.userName, roll.label, roll.secret ? 1 : 0, JSON.stringify(roll.detail), roll.createdAt],
    );
    await db.run(
      `DELETE FROM rolls WHERE campaign_id = ? AND id NOT IN
         (SELECT id FROM rolls WHERE campaign_id = ? ORDER BY created_at DESC LIMIT ${ROLL_HISTORY})`,
      [roll.campaignId, roll.campaignId],
    );
  },
  async recent(campaignId: string, includeSecret: boolean): Promise<RollRecord[]> {
    const rows = await db.all<RollRow>(
      `SELECT * FROM rolls WHERE campaign_id = ? ${includeSecret ? '' : 'AND secret = 0'} ORDER BY created_at DESC LIMIT 50`,
      [campaignId],
    );
    return rows.map(toRoll).reverse();
  },
};

// ---------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------
const CHAT_HISTORY = 200;

export const messages = {
  async add(msg: ChatMessage): Promise<void> {
    await db.run('INSERT INTO messages (id, campaign_id, user_id, user_name, text, created_at) VALUES (?, ?, ?, ?, ?, ?)', [
      msg.id,
      msg.campaignId,
      msg.userId,
      msg.userName,
      msg.text,
      msg.createdAt,
    ]);
    await db.run(
      `DELETE FROM messages WHERE campaign_id = ? AND id NOT IN
         (SELECT id FROM messages WHERE campaign_id = ? ORDER BY created_at DESC LIMIT ${CHAT_HISTORY})`,
      [msg.campaignId, msg.campaignId],
    );
  },
  async recent(campaignId: string): Promise<ChatMessage[]> {
    const rows = await db.all<MessageRow>('SELECT * FROM messages WHERE campaign_id = ? ORDER BY created_at DESC LIMIT 100', [campaignId]);
    return rows.map(toMessage).reverse();
  },
};
