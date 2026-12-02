
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"ceremony_id": string,"created_at": string,"details": NonNullable<Json>,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"ceremony_id": string,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: never
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"ceremony_id"?: string,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_ceremony_id_fkey"
      columns: ["ceremony_id"]
isOneToOne: false
      referencedRelation: "ceremonies"
      referencedColumns: ["id"]
    }
                  ]
                },"award_categories": {
                  Row: {
                    "approved_at": string | null,"award_key": string,"ceremony_id": string,"created_at": string,"enabled": boolean,"host_selection": Json | null,"id": string,"override": Json | null,"revealed_at": string | null,"selection_mode": string,"sort_order": number,"status": string,"unavailable_reason": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_at"?: string | null,"award_key": string,"ceremony_id": string,"created_at"?: string,"enabled"?: boolean,"host_selection"?: Json | null,"id"?: string,"override"?: Json | null,"revealed_at"?: string | null,"selection_mode": string,"sort_order": number,"status"?: string,"unavailable_reason"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "approved_at"?: string | null,"award_key"?: string,"ceremony_id"?: string,"created_at"?: string,"enabled"?: boolean,"host_selection"?: Json | null,"id"?: string,"override"?: Json | null,"revealed_at"?: string | null,"selection_mode"?: string,"sort_order"?: number,"status"?: string,"unavailable_reason"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "award_categories_ceremony_id_fkey"
      columns: ["ceremony_id"]
isOneToOne: false
      referencedRelation: "ceremonies"
      referencedColumns: ["id"]
    }
                  ]
                },"ceremonies": {
                  Row: {
                    "allow_self_reported": boolean,"awards_generated_at": string | null,"awards_locked_at": string | null,"capacity": number,"created_at": string,"description": string | null,"edition": number,"host_id": string,"id": string,"is_demo": boolean,"live_ended_at": string | null,"live_started_at": string | null,"min_participants": number,"mode": string,"name": string,"old_soul_cutoff_year": number,"results_published_at": string | null,"results_share_key": string,"results_visibility": string,"scheduled_at": string | null,"show_nominations_early": boolean,"show_profiles": boolean,"slug": string,"submission_deadline": string | null,"submissions_locked_at": string | null,"updated_at": string,"welcome_message": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "allow_self_reported"?: boolean,"awards_generated_at"?: string | null,"awards_locked_at"?: string | null,"capacity"?: number,"created_at"?: string,"description"?: string | null,"edition"?: number,"host_id": string,"id"?: string,"is_demo"?: boolean,"live_ended_at"?: string | null,"live_started_at"?: string | null,"min_participants"?: number,"mode"?: string,"name": string,"old_soul_cutoff_year"?: number,"results_published_at"?: string | null,"results_share_key": string,"results_visibility"?: string,"scheduled_at"?: string | null,"show_nominations_early"?: boolean,"show_profiles"?: boolean,"slug": string,"submission_deadline"?: string | null,"submissions_locked_at"?: string | null,"updated_at"?: string,"welcome_message"?: string | null
                  }
                  Update: {
                    "allow_self_reported"?: boolean,"awards_generated_at"?: string | null,"awards_locked_at"?: string | null,"capacity"?: number,"created_at"?: string,"description"?: string | null,"edition"?: number,"host_id"?: string,"id"?: string,"is_demo"?: boolean,"live_ended_at"?: string | null,"live_started_at"?: string | null,"min_participants"?: number,"mode"?: string,"name"?: string,"old_soul_cutoff_year"?: number,"results_published_at"?: string | null,"results_share_key"?: string,"results_visibility"?: string,"scheduled_at"?: string | null,"show_nominations_early"?: boolean,"show_profiles"?: boolean,"slug"?: string,"submission_deadline"?: string | null,"submissions_locked_at"?: string | null,"updated_at"?: string,"welcome_message"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"ceremony_events": {
                  Row: {
                    "action": string,"actor_id": string | null,"award_key": string | null,"ceremony_id": string,"created_at": string,"from_phase": string | null,"id": number,"to_phase": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"award_key"?: string | null,"ceremony_id": string,"created_at"?: string,"from_phase"?: string | null,"id"?: never,"to_phase"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"award_key"?: string | null,"ceremony_id"?: string,"created_at"?: string,"from_phase"?: string | null,"id"?: never,"to_phase"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ceremony_events_ceremony_id_fkey"
      columns: ["ceremony_id"]
isOneToOne: false
      referencedRelation: "ceremonies"
      referencedColumns: ["id"]
    }
                  ]
                },"ceremony_live_state": {
                  Row: {
                    "award_position": number,"ceremony_id": string,"nominee_step": number,"paused": boolean,"payload": NonNullable<Json>,"phase": string,"updated_at": string,"updated_by": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "award_position"?: number,"ceremony_id": string,"nominee_step"?: number,"paused"?: boolean,"payload"?: NonNullable<Json>,"phase"?: string,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Update: {
                    "award_position"?: number,"ceremony_id"?: string,"nominee_step"?: number,"paused"?: boolean,"payload"?: NonNullable<Json>,"phase"?: string,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "ceremony_live_state_ceremony_id_fkey"
      columns: ["ceremony_id"]
isOneToOne: true
      referencedRelation: "ceremonies"
      referencedColumns: ["id"]
    }
                  ]
                },"invitation_tokens": {
                  Row: {
                    "ceremony_id": string,"created_at": string,"created_by": string | null,"display_token": string | null,"expires_at": string | null,"id": string,"kind": string,"last_used_at": string | null,"max_uses": number | null,"participant_id": string | null,"revoked_at": string | null,"token_hash": string,"use_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ceremony_id": string,"created_at"?: string,"created_by"?: string | null,"display_token"?: string | null,"expires_at"?: string | null,"id"?: string,"kind": string,"last_used_at"?: string | null,"max_uses"?: number | null,"participant_id"?: string | null,"revoked_at"?: string | null,"token_hash": string,"use_count"?: number
                  }
                  Update: {
                    "ceremony_id"?: string,"created_at"?: string,"created_by"?: string | null,"display_token"?: string | null,"expires_at"?: string | null,"id"?: string,"kind"?: string,"last_used_at"?: string | null,"max_uses"?: number | null,"participant_id"?: string | null,"revoked_at"?: string | null,"token_hash"?: string,"use_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitation_tokens_ceremony_id_fkey"
      columns: ["ceremony_id"]
isOneToOne: false
      referencedRelation: "ceremonies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitation_tokens_participant_id_fkey"
      columns: ["participant_id"]
isOneToOne: false
      referencedRelation: "participants"
      referencedColumns: ["id"]
    }
                  ]
                },"music_artists": {
                  Row: {
                    "ceremony_id": string,"created_at": string,"genres": (string)[],"host_verified": boolean,"id": string,"metadata_conflict": boolean,"metadata_source": string | null,"name": string,"name_key": string,"origin_country": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ceremony_id": string,"created_at"?: string,"genres"?: (string)[],"host_verified"?: boolean,"id"?: string,"metadata_conflict"?: boolean,"metadata_source"?: string | null,"name": string,"name_key": string,"origin_country"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "ceremony_id"?: string,"created_at"?: string,"genres"?: (string)[],"host_verified"?: boolean,"id"?: string,"metadata_conflict"?: boolean,"metadata_source"?: string | null,"name"?: string,"name_key"?: string,"origin_country"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "music_artists_ceremony_id_fkey"
      columns: ["ceremony_id"]
isOneToOne: false
      referencedRelation: "ceremonies"
      referencedColumns: ["id"]
    }
                  ]
                },"music_tracks": {
                  Row: {
                    "artist_id": string | null,"artist_key": string,"ceremony_id": string,"created_at": string,"host_verified": boolean,"id": string,"is_bollywood": boolean | null,"metadata_conflict": boolean,"metadata_source": string | null,"release_year": number | null,"title": string,"title_key": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "artist_id"?: string | null,"artist_key"?: string,"ceremony_id": string,"created_at"?: string,"host_verified"?: boolean,"id"?: string,"is_bollywood"?: boolean | null,"metadata_conflict"?: boolean,"metadata_source"?: string | null,"release_year"?: number | null,"title": string,"title_key": string,"updated_at"?: string
                  }
                  Update: {
                    "artist_id"?: string | null,"artist_key"?: string,"ceremony_id"?: string,"created_at"?: string,"host_verified"?: boolean,"id"?: string,"is_bollywood"?: boolean | null,"metadata_conflict"?: boolean,"metadata_source"?: string | null,"release_year"?: number | null,"title"?: string,"title_key"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "music_tracks_artist_id_fkey"
      columns: ["artist_id"]
isOneToOne: false
      referencedRelation: "music_artists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "music_tracks_ceremony_id_fkey"
      columns: ["ceremony_id"]
isOneToOne: false
      referencedRelation: "ceremonies"
      referencedColumns: ["id"]
    }
                  ]
                },"nominations": {
                  Row: {
                    "award_id": string,"ceremony_id": string,"created_at": string,"id": string,"participant_id": string,"partner_participant_id": string | null,"rank": number,"score": number | null,"score_label": string | null,"stats": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "award_id": string,"ceremony_id": string,"created_at"?: string,"id"?: string,"participant_id": string,"partner_participant_id"?: string | null,"rank": number,"score"?: number | null,"score_label"?: string | null,"stats"?: NonNullable<Json>
                  }
                  Update: {
                    "award_id"?: string,"ceremony_id"?: string,"created_at"?: string,"id"?: string,"participant_id"?: string,"partner_participant_id"?: string | null,"rank"?: number,"score"?: number | null,"score_label"?: string | null,"stats"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "nominations_award_id_fkey"
      columns: ["award_id"]
isOneToOne: false
      referencedRelation: "award_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "nominations_ceremony_id_fkey"
      columns: ["ceremony_id"]
isOneToOne: false
      referencedRelation: "ceremonies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "nominations_participant_id_fkey"
      columns: ["participant_id"]
isOneToOne: false
      referencedRelation: "participants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "nominations_partner_participant_id_fkey"
      columns: ["partner_participant_id"]
isOneToOne: false
      referencedRelation: "participants"
      referencedColumns: ["id"]
    }
                  ]
                },"participants": {
                  Row: {
                    "ceremony_id": string,"consented_at": string,"created_at": string,"display_name": string,"id": string,"is_host": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ceremony_id": string,"consented_at": string,"created_at"?: string,"display_name": string,"id"?: string,"is_host"?: boolean,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "ceremony_id"?: string,"consented_at"?: string,"created_at"?: string,"display_name"?: string,"id"?: string,"is_host"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "participants_ceremony_id_fkey"
      columns: ["ceremony_id"]
isOneToOne: false
      referencedRelation: "ceremonies"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string | null,"id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string | null,"id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string | null,"id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"rate_limits": {
                  Row: {
                    "bucket": string,"hits": number,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket": string,"hits"?: number,"window_start": string
                  }
                  Update: {
                    "bucket"?: string,"hits"?: number,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"share_cards": {
                  Row: {
                    "award_id": string,"ceremony_id": string,"created_at": string,"id": string,"participant_id": string,"winner_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "award_id": string,"ceremony_id": string,"created_at"?: string,"id"?: string,"participant_id": string,"winner_id": string
                  }
                  Update: {
                    "award_id"?: string,"ceremony_id"?: string,"created_at"?: string,"id"?: string,"participant_id"?: string,"winner_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "share_cards_award_id_fkey"
      columns: ["award_id"]
isOneToOne: false
      referencedRelation: "award_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "share_cards_ceremony_id_fkey"
      columns: ["ceremony_id"]
isOneToOne: false
      referencedRelation: "ceremonies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "share_cards_participant_id_fkey"
      columns: ["participant_id"]
isOneToOne: false
      referencedRelation: "participants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "share_cards_winner_id_fkey"
      columns: ["winner_id"]
isOneToOne: false
      referencedRelation: "winners"
      referencedColumns: ["id"]
    }
                  ]
                },"submission_artists": {
                  Row: {
                    "artist_id": string,"rank": number,"source": string,"submission_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "artist_id": string,"rank": number,"source": string,"submission_id": string
                  }
                  Update: {
                    "artist_id"?: string,"rank"?: number,"source"?: string,"submission_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "submission_artists_artist_id_fkey"
      columns: ["artist_id"]
isOneToOne: false
      referencedRelation: "music_artists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "submission_artists_submission_id_fkey"
      columns: ["submission_id"]
isOneToOne: false
      referencedRelation: "submissions"
      referencedColumns: ["id"]
    }
                  ]
                },"submission_tracks": {
                  Row: {
                    "rank": number,"source": string,"submission_id": string,"track_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "rank": number,"source": string,"submission_id": string,"track_id": string
                  }
                  Update: {
                    "rank"?: number,"source"?: string,"submission_id"?: string,"track_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "submission_tracks_submission_id_fkey"
      columns: ["submission_id"]
isOneToOne: false
      referencedRelation: "submissions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "submission_tracks_track_id_fkey"
      columns: ["track_id"]
isOneToOne: false
      referencedRelation: "music_tracks"
      referencedColumns: ["id"]
    }
                  ]
                },"submissions": {
                  Row: {
                    "ceremony_id": string,"consent_at": string,"created_at": string,"host_verified_at": string | null,"id": string,"method": string,"participant_id": string,"source_url": string | null,"stats": NonNullable<Json>,"status": string,"submitted_at": string | null,"unavailable_fields": (string)[],"updated_at": string,"validation_warnings": (string)[],"wrapped_year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ceremony_id": string,"consent_at": string,"created_at"?: string,"host_verified_at"?: string | null,"id"?: string,"method": string,"participant_id": string,"source_url"?: string | null,"stats"?: NonNullable<Json>,"status"?: string,"submitted_at"?: string | null,"unavailable_fields"?: (string)[],"updated_at"?: string,"validation_warnings"?: (string)[],"wrapped_year": number
                  }
                  Update: {
                    "ceremony_id"?: string,"consent_at"?: string,"created_at"?: string,"host_verified_at"?: string | null,"id"?: string,"method"?: string,"participant_id"?: string,"source_url"?: string | null,"stats"?: NonNullable<Json>,"status"?: string,"submitted_at"?: string | null,"unavailable_fields"?: (string)[],"updated_at"?: string,"validation_warnings"?: (string)[],"wrapped_year"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "submissions_ceremony_id_fkey"
      columns: ["ceremony_id"]
isOneToOne: false
      referencedRelation: "ceremonies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "submissions_participant_id_fkey"
      columns: ["participant_id"]
isOneToOne: true
      referencedRelation: "participants"
      referencedColumns: ["id"]
    }
                  ]
                },"votes": {
                  Row: {
                    "award_id": string,"ceremony_id": string,"created_at": string,"id": string,"nominee_participant_id": string,"voter_participant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "award_id": string,"ceremony_id": string,"created_at"?: string,"id"?: string,"nominee_participant_id": string,"voter_participant_id": string
                  }
                  Update: {
                    "award_id"?: string,"ceremony_id"?: string,"created_at"?: string,"id"?: string,"nominee_participant_id"?: string,"voter_participant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "votes_award_id_fkey"
      columns: ["award_id"]
isOneToOne: false
      referencedRelation: "award_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "votes_ceremony_id_fkey"
      columns: ["ceremony_id"]
isOneToOne: false
      referencedRelation: "ceremonies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "votes_nominee_participant_id_fkey"
      columns: ["nominee_participant_id"]
isOneToOne: false
      referencedRelation: "participants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "votes_voter_participant_id_fkey"
      columns: ["voter_participant_id"]
isOneToOne: false
      referencedRelation: "participants"
      referencedColumns: ["id"]
    }
                  ]
                },"winners": {
                  Row: {
                    "award_id": string,"ceremony_id": string,"commentary": string,"created_at": string,"decided_by": string | null,"explanation": string,"id": string,"is_joint": boolean,"is_override": boolean,"override_reason": string | null,"participant_id": string,"partner_participant_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "award_id": string,"ceremony_id": string,"commentary": string,"created_at"?: string,"decided_by"?: string | null,"explanation": string,"id"?: string,"is_joint"?: boolean,"is_override"?: boolean,"override_reason"?: string | null,"participant_id": string,"partner_participant_id"?: string | null
                  }
                  Update: {
                    "award_id"?: string,"ceremony_id"?: string,"commentary"?: string,"created_at"?: string,"decided_by"?: string | null,"explanation"?: string,"id"?: string,"is_joint"?: boolean,"is_override"?: boolean,"override_reason"?: string | null,"participant_id"?: string,"partner_participant_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "winners_award_id_fkey"
      columns: ["award_id"]
isOneToOne: false
      referencedRelation: "award_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "winners_ceremony_id_fkey"
      columns: ["ceremony_id"]
isOneToOne: false
      referencedRelation: "ceremonies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "winners_participant_id_fkey"
      columns: ["participant_id"]
isOneToOne: false
      referencedRelation: "participants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "winners_partner_participant_id_fkey"
      columns: ["partner_participant_id"]
isOneToOne: false
      referencedRelation: "participants"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "can_read_artist":
{ Args: { "p_artist_id": string }; Returns: boolean
                           },
"can_read_submission":
{ Args: { "p_submission_id": string }; Returns: boolean
                           },
"can_read_track":
{ Args: { "p_track_id": string }; Returns: boolean
                           },
"can_view_award_nominations":
{ Args: { "p_award_id": string }; Returns: boolean
                           },
"can_view_award_result":
{ Args: { "p_award_id": string }; Returns: boolean
                           },
"check_rate_limit":
{ Args: { "p_bucket": string,"p_max": number,"p_window_seconds": number }; Returns: boolean
                           },
"is_ceremony_host":
{ Args: { "p_ceremony_id": string }; Returns: boolean
                           },
"is_ceremony_member":
{ Args: { "p_ceremony_id": string }; Returns: boolean
                           },
"owns_submission":
{ Args: { "p_submission_id": string }; Returns: boolean
                           },
"prune_music_catalog":
{ Args: { "p_ceremony_id": string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
