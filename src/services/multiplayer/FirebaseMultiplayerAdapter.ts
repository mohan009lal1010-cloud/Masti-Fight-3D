import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth, signInAnonymously, User } from 'firebase/auth';
import { Database, get, getDatabase, onDisconnect, onValue, ref, runTransaction, set, update } from 'firebase/database';
import { ArenaId, CharacterId, FighterAnimState } from '../../types/game';
import { getFirebaseClientConfig, isFirebaseConfigured } from './firebaseConfig';

export interface RemoteFighterSnapshot { x: number; y: number; z: number; yaw: number; health: number; state: FighterAnimState; hitSeq: number; hitDamage: number; updatedAt: number; }
export interface MultiplayerRoomState { roomCode: string; arenaId: ArenaId; hostCharacter: CharacterId; guestCharacter: CharacterId | null; status: 'waiting' | 'active' | 'finished'; }
export interface MultiplayerResult<T = void> { ok: boolean; data?: T; message: string; }

/** Authenticated Firebase Realtime Database room client. */
export class FirebaseMultiplayerAdapter {
  private app: FirebaseApp | null = null;
  private auth: Auth | null = null;
  private db: Database | null = null;
  private activeRoomPath: string | null = null;
  private role: 'host' | 'guest' | null = null;
  private uid: string | null = null;

  public isReady(): boolean { return isFirebaseConfigured(); }

  private ensureServices(): boolean {
    if (!isFirebaseConfigured()) return false;
    if (!this.app) this.app = getApps().length ? getApps()[0] : initializeApp(getFirebaseClientConfig());
    this.auth ??= getAuth(this.app);
    this.db ??= getDatabase(this.app);
    return true;
  }

  public async signIn(): Promise<MultiplayerResult<{ uid: string }>> {
    if (!this.ensureServices() || !this.auth) return { ok: false, message: 'Firebase config missing. Check the .env file before enabling Online.' };
    try {
      const user: User = this.auth.currentUser ?? (await signInAnonymously(this.auth)).user;
      this.uid = user.uid;
      return { ok: true, data: { uid: user.uid }, message: 'Online sign-in successful.' };
    } catch (error) { return { ok: false, message: this.describeError(error) }; }
  }

  public async createRoom(hostCharacter: CharacterId, arenaId: ArenaId): Promise<MultiplayerResult<MultiplayerRoomState>> {
    const login = await this.signIn();
    if (!login.ok || !this.db || !this.uid) return { ok: false, message: login.message };
    try {
      let roomCode = ''; let created = false;
      for (let attempt = 0; attempt < 5 && !created; attempt += 1) {
        roomCode = Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, '0');
        const roomRef = ref(this.db, `masti_rooms/${roomCode}`);
        const result = await runTransaction(roomRef, (current) => current !== null ? undefined : {
          meta: { roomCode, arenaId, hostCharacter, guestCharacter: null, status: 'waiting' },
          members: { host: this.uid, guest: null }, players: {}, createdAt: Date.now(),
        }, { applyLocally: false });
        created = result.committed;
      }
      if (!created) return { ok: false, message: 'Room code could not be generated. Please try again.' };
      this.activeRoomPath = `masti_rooms/${roomCode}`; this.role = 'host';
      await onDisconnect(ref(this.db, `${this.activeRoomPath}/members/host`)).remove();
      return { ok: true, data: { roomCode, arenaId, hostCharacter, guestCharacter: null, status: 'waiting' }, message: 'Room created.' };
    } catch (error) { return { ok: false, message: this.describeError(error) }; }
  }

  public async joinRoom(roomCode: string, guestCharacter: CharacterId): Promise<MultiplayerResult<MultiplayerRoomState>> {
    const login = await this.signIn();
    if (!login.ok || !this.db || !this.uid) return { ok: false, message: login.message };

    const cleanCode = roomCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(cleanCode)) return { ok: false, message: 'Room code must be 6 letters or numbers.' };

    try {
      const roomRef = ref(this.db, `masti_rooms/${cleanCode}`);
      const roomSnapshot = await get(roomRef);

      if (!roomSnapshot.exists()) return { ok: false, message: 'Room not found. Check the code.' };

      const roomData = roomSnapshot.val();
      if (!roomData?.members?.host) return { ok: false, message: 'Host ID missing from room.' };
      if (roomData?.meta?.status !== 'waiting') return { ok: false, message: 'Room is not waiting for a guest.' };

      const uid = this.uid;
      const guestRef = ref(this.db, `masti_rooms/${cleanCode}/members/guest`);

      const result = await runTransaction(
        guestRef,
        (current) => current === null || current === uid ? uid : undefined,
        { applyLocally: false }
      );

      if (!result.committed) {
        return { ok: false, message: 'Join blocked: Guest slot already occupied.' };
      }

      await update(roomRef, {
        'meta/guestCharacter': guestCharacter,
        'meta/status': 'active',
      });

      const metaSnapshot = await get(ref(this.db, `masti_rooms/${cleanCode}/meta`));
      const meta = metaSnapshot.val() as MultiplayerRoomState | null;
      if (!meta) return { ok: false, message: 'Room joined, but room details could not be loaded.' };

      this.activeRoomPath = `masti_rooms/${cleanCode}`;
      this.role = 'guest';
      await onDisconnect(ref(this.db, `${this.activeRoomPath}/members/guest`)).remove();

      return { ok: true, data: meta, message: `Joined room ${cleanCode}.` };
    } catch (error) {
      return { ok: false, message: this.describeError(error) };
    }
  }

  public async pushFighterState(role: 'host' | 'guest', snapshot: RemoteFighterSnapshot): Promise<void> {
    if (!this.db || !this.activeRoomPath || !this.uid || role !== this.role) return;
    try { await set(ref(this.db, `${this.activeRoomPath}/players/${role}`), { ...snapshot, uid: this.uid }); }
    catch (error) { console.warn('[MastiFight] state sync failed:', this.describeError(error)); }
  }

  public subscribeOpponent(opponentRole: 'host' | 'guest', onSnapshot: (snap: RemoteFighterSnapshot) => void): () => void {
    if (!this.db || !this.activeRoomPath || opponentRole === this.role) return () => {};
    const oppRef = ref(this.db, `${this.activeRoomPath}/players/${opponentRole}`);
    return onValue(oppRef, (snapshot) => {
      const value = snapshot.val() as RemoteFighterSnapshot | null;
      if (value && typeof value.x === 'number' && typeof value.health === 'number') onSnapshot(value);
    });
  }


  public subscribeRoomState(onState: (state: MultiplayerRoomState) => void): () => void {
    if (!this.db || !this.activeRoomPath) return () => {};
    const roomRef = ref(this.db, `${this.activeRoomPath}/meta`);
    return onValue(roomRef, (snapshot) => {
      const value = snapshot.val();
      if (value?.roomCode && value?.arenaId && value?.hostCharacter) onState(value as MultiplayerRoomState);
    });
  }

  public getOpponentRole(): 'host' | 'guest' | null {
    if (!this.role) return null;
    return this.role === 'host' ? 'guest' : 'host';
  }

  public getCurrentRole(): 'host' | 'guest' | null { return this.role; }

  public disconnect(): void { this.activeRoomPath = null; this.role = null; }

  private describeError(error: unknown): string {
    const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
    if (code.includes('permission-denied')) return 'Firebase Database Rules ne access roka hai. Secure Rules set karne honge.';
    if (code.includes('operation-not-allowed')) return 'Firebase Console me Anonymous sign-in enable karein.';
    if (code.includes('network')) return 'Internet connection check karke dobara try karein.';
    return error instanceof Error ? error.message : 'Firebase connection failed. Please try again.';
  }
}
export const multiplayerAdapter = new FirebaseMultiplayerAdapter();
