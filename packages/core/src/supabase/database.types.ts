
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "profile_lookup_log": {
                  Row: {
                    "created_at": string,"id": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"updated_at": string,"user_id": string,"username": string,"username_changed_at": string,"visibility": Database["public"]['Enums']["profile_visibility"],"visibility_chosen_at": string | null,"visibility_prompt_dismissed": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"updated_at"?: string,"user_id": string,"username": string,"username_changed_at"?: string,"visibility"?: Database["public"]['Enums']["profile_visibility"],"visibility_chosen_at"?: string | null,"visibility_prompt_dismissed"?: boolean
                  }
                  Update: {
                    "created_at"?: string,"updated_at"?: string,"user_id"?: string,"username"?: string,"username_changed_at"?: string,"visibility"?: Database["public"]['Enums']["profile_visibility"],"visibility_chosen_at"?: string | null,"visibility_prompt_dismissed"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"user_blocks": {
                  Row: {
                    "blocked_id": string,"created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"created_at"?: string,"user_id": string
                  }
                  Update: {
                    "blocked_id"?: string,"created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_episode_state": {
                  Row: {
                    "created_at": string,"episode_id": number,"episode_number": number,"rating": number | null,"season_number": number,"show_id": number,"updated_at": string,"user_id": string,"watched_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"episode_id": number,"episode_number": number,"rating"?: number | null,"season_number": number,"show_id": number,"updated_at"?: string,"user_id": string,"watched_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"episode_id"?: number,"episode_number"?: number,"rating"?: number | null,"season_number"?: number,"show_id"?: number,"updated_at"?: string,"user_id"?: string,"watched_at"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"user_follow_log": {
                  Row: {
                    "created_at": string,"id": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_follows": {
                  Row: {
                    "approved_at": string | null,"created_at": string,"followed_id": string,"status": Database["public"]['Enums']["follow_status"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_at"?: string | null,"created_at"?: string,"followed_id": string,"status": Database["public"]['Enums']["follow_status"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "approved_at"?: string | null,"created_at"?: string,"followed_id"?: string,"status"?: Database["public"]['Enums']["follow_status"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_game_state": {
                  Row: {
                    "added_at": string,"created_at": string,"finished_at": string | null,"game_id": number,"rating": number | null,"started_at": string | null,"status": Database["public"]['Enums']["game_status"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"created_at"?: string,"finished_at"?: string | null,"game_id": number,"rating"?: number | null,"started_at"?: string | null,"status": Database["public"]['Enums']["game_status"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "added_at"?: string,"created_at"?: string,"finished_at"?: string | null,"game_id"?: number,"rating"?: number | null,"started_at"?: string | null,"status"?: Database["public"]['Enums']["game_status"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_movie_state": {
                  Row: {
                    "created_at": string,"in_watchlist": boolean,"movie_id": number,"rating": number | null,"updated_at": string,"user_id": string,"watched_at": string | null,"watchlisted_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"in_watchlist"?: boolean,"movie_id": number,"rating"?: number | null,"updated_at"?: string,"user_id": string,"watched_at"?: string | null,"watchlisted_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"in_watchlist"?: boolean,"movie_id"?: number,"rating"?: number | null,"updated_at"?: string,"user_id"?: string,"watched_at"?: string | null,"watchlisted_at"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"user_show_state": {
                  Row: {
                    "created_at": string,"show_id": number,"tracked_at": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"show_id": number,"tracked_at"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"show_id"?: number,"tracked_at"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "user_tracked_shows": {
                  Row: {
                    "last_activity_at": string | null,"last_regular_watched_at": string | null,"last_watched_at": string | null,"show_id": number,"tracked_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "approve_follow":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"block_user":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"decline_follow":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"delete_own_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"find_profile":
{ Args: { "p_username": string }; Returns: {
              "access": Database["public"]['Enums']["profile_access_level"],"episodes_watched": number,"follower_count": number,"following_count": number,"games_finished": number,"movies_watched": number,"my_follow": Database["public"]['Enums']["follow_state"],"shows_tracked": number,"their_follow": Database["public"]['Enums']["follow_state"],"user_id": string,"username": string,"visibility": Database["public"]['Enums']["profile_visibility"]
            }[]
                           },
"follow_user":
{ Args: { "p_user_id": string }; Returns: Database["public"]['Enums']["follow_state"]
                           },
"get_profile":
{ Args: { "p_username": string }; Returns: {
              "access": Database["public"]['Enums']["profile_access_level"],"episodes_watched": number,"follower_count": number,"following_count": number,"games_finished": number,"movies_watched": number,"my_follow": Database["public"]['Enums']["follow_state"],"shows_tracked": number,"their_follow": Database["public"]['Enums']["follow_state"],"user_id": string,"username": string,"visibility": Database["public"]['Enums']["profile_visibility"]
            }[]
                           },
"lock_profile_pair":
{ Args: { "p_one": string,"p_two": string }; Returns: undefined
                           },
"mark_episode_watched":
{ Args: { "p_episode_id": number,"p_episode_number": number,"p_season_number": number,"p_show_id": number }; Returns: {
              "created_at": string,"episode_id": number,"episode_number": number,"newly_marked": boolean,"rating": number,"season_number": number,"show_id": number,"show_tracked": boolean,"updated_at": string,"user_id": string,"watched_at": string
            }[]
                           },
"mark_movie_watched":
{ Args: { "p_movie_id": number }; Returns: {
              "created_at": string,
"in_watchlist": boolean,
"movie_id": number,
"rating": number | null,
"updated_at": string,
"user_id": string,
"watched_at": string | null,
"watchlisted_at": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "user_movie_state"
        isOneToOne: true
        isSetofReturn: false
      } },
"mark_season_watched":
{ Args: { "p_episode_ids": (number)[],"p_episode_numbers": (number)[],"p_season_number": number,"p_show_id": number }; Returns: {
              "marked_ids": (number)[],"show_tracked": boolean
            }[]
                           },
"my_blocked":
{ Args: Record<PropertyKey, never>; Returns: {
              "list_position": number,"user_id": string,"username": string
            }[]
                           },
"my_follow_requests":
{ Args: Record<PropertyKey, never>; Returns: {
              "list_position": number,"user_id": string,"username": string
            }[]
                           },
"my_followers":
{ Args: Record<PropertyKey, never>; Returns: {
              "list_position": number,"user_id": string,"username": string
            }[]
                           },
"my_following":
{ Args: Record<PropertyKey, never>; Returns: {
              "list_position": number,"user_id": string,"username": string
            }[]
                           },
"my_profile":
{ Args: Record<PropertyKey, never>; Returns: {
              "access": Database["public"]['Enums']["profile_access_level"],"episodes_watched": number,"follower_count": number,"following_count": number,"games_finished": number,"movies_watched": number,"my_follow": Database["public"]['Enums']["follow_state"],"shows_tracked": number,"their_follow": Database["public"]['Enums']["follow_state"],"user_id": string,"username": string,"visibility": Database["public"]['Enums']["profile_visibility"]
            }[]
                           },
"my_sent_requests":
{ Args: Record<PropertyKey, never>; Returns: {
              "list_position": number,"user_id": string,"username": string
            }[]
                           },
"plan_movie":
{ Args: { "p_movie_id": number }; Returns: {
              "cleared_rating": number,"cleared_watched_at": string
            }[]
                           },
"profile_access":
{ Args: { "p_owner": string,"p_viewer": string }; Returns: Database["public"]['Enums']["profile_access_level"]
                           },
"profile_games":
{ Args: { "p_user_id": string }; Returns: {
              "game_id": number,"list_position": number,"rating": number,"status": Database["public"]['Enums']["game_status"]
            }[]
                           },
"profile_movies":
{ Args: { "p_user_id": string }; Returns: {
              "list_position": number,"movie_id": number,"rating": number,"state": string
            }[]
                           },
"profile_shows":
{ Args: { "p_user_id": string }; Returns: {
              "activity_position": number,"seasons": Json,"show_id": number,"tracked_position": number,"watched_position": number
            }[]
                           },
"rate_episode":
{ Args: { "p_episode_id": number,"p_episode_number": number,"p_rating": number,"p_season_number": number,"p_show_id": number }; Returns: {
              "created_at": string,"episode_id": number,"episode_number": number,"rating": number,"season_number": number,"show_id": number,"show_tracked": boolean,"updated_at": string,"user_id": string,"watched_at": string
            }[]
                           },
"rate_game":
{ Args: { "p_game_id": number,"p_rating": number }; Returns: undefined
                           },
"rate_movie":
{ Args: { "p_movie_id": number,"p_rating": number }; Returns: {
              "created_at": string,
"in_watchlist": boolean,
"movie_id": number,
"rating": number | null,
"updated_at": string,
"user_id": string,
"watched_at": string | null,
"watchlisted_at": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "user_movie_state"
        isOneToOne: true
        isSetofReturn: false
      } },
"remove_follower":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"remove_game":
{ Args: { "p_game_id": number }; Returns: {
              "removed_added_at": string,"removed_at": string,"removed_finished_at": string,"removed_rating": number,"removed_started_at": string,"removed_status": Database["public"]['Enums']["game_status"]
            }[]
                           },
"require_caller":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"require_library_access":
{ Args: { "p_owner": string }; Returns: undefined
                           },
"restore_episodes_watched":
{ Args: { "p_entries": Json,"p_show_id": number }; Returns: number
                           },
"restore_game_status":
{ Args: { "p_added_at": string,"p_finished_at"?: string,"p_game_id": number,"p_rating"?: number,"p_started_at"?: string,"p_status": Database["public"]['Enums']["game_status"] }; Returns: undefined
                           },
"restore_movie_watched":
{ Args: { "p_movie_id": number,"p_rating"?: number,"p_watched_at": string }; Returns: undefined
                           },
"restore_movie_watchlist":
{ Args: { "p_movie_id": number }; Returns: undefined
                           },
"restore_removed_game":
{ Args: { "p_added_at": string,"p_finished_at"?: string,"p_game_id": number,"p_rating"?: number,"p_removed_at": string,"p_started_at"?: string,"p_status": Database["public"]['Enums']["game_status"] }; Returns: undefined
                           },
"restore_show_tracking":
{ Args: { "p_show_id": number,"p_tracked_at": string }; Returns: {
              "created_at": string,
"show_id": number,
"tracked_at": string,
"updated_at": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "user_show_state"
        isOneToOne: true
        isSetofReturn: false
      } },
"sender_follow_state":
{ Args: { "p_status": Database["public"]['Enums']["follow_status"] }; Returns: Database["public"]['Enums']["follow_state"]
                           },
"set_game_status":
{ Args: { "p_game_id": number,"p_status": Database["public"]['Enums']["game_status"] }; Returns: {
              "prev_added_at": string,"prev_finished_at": string,"prev_rating": number,"prev_started_at": string,"prev_status": Database["public"]['Enums']["game_status"]
            }[]
                           },
"set_profile_visibility":
{ Args: { "p_visibility": Database["public"]['Enums']["profile_visibility"] }; Returns: undefined
                           },
"track_show":
{ Args: { "p_show_id": number }; Returns: boolean
                           },
"track_show_after_watch":
{ Args: { "p_newly_watched": boolean,"p_season_number": number,"p_show_id": number }; Returns: boolean
                           },
"unblock_user":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"unfollow_user":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"unmark_episodes_watched":
{ Args: { "p_episode_ids": (number)[],"p_show_id": number }; Returns: {
              "episode_id": number,"watched_at": string
            }[]
                           },
"unmark_movie_watched":
{ Args: { "p_movie_id": number }; Returns: {
              "cleared_rating": number,"cleared_watched_at": string
            }[]
                           },
"untrack_show":
{ Args: { "p_show_id": number }; Returns: {
              "tracked_at": string
            }[]
                           },
"username_available":
{ Args: { "p_username": string }; Returns: boolean
                           }
          }
          Enums: {
            "follow_state": "none"|"requested"|"following","follow_status": "pending"|"approved"|"declined","game_status": "want_to_play"|"playing"|"finished","profile_access_level": "self"|"full"|"limited"|"blocked_by_you"|"none","profile_visibility": "public"|"private"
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
  "public": {
          Enums: {
            "follow_state": ["none", "requested", "following"],"follow_status": ["pending", "approved", "declined"],"game_status": ["want_to_play", "playing", "finished"],"profile_access_level": ["self", "full", "limited", "blocked_by_you", "none"],"profile_visibility": ["public", "private"]
          }
        }
} as const
