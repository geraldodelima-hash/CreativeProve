export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      analysis_executions: {
        Row: {
          completed_at: string | null
          created_at: string
          creative_id: string
          emotional_analysis_result: Json | null
          error_message: string | null
          execution_type: string
          eye_tracking_result: Json | null
          failed_at: string | null
          id: string
          retry_count: number | null
          started_at: string
          status: string
          step: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          creative_id: string
          emotional_analysis_result?: Json | null
          error_message?: string | null
          execution_type: string
          eye_tracking_result?: Json | null
          failed_at?: string | null
          id?: string
          retry_count?: number | null
          started_at?: string
          status: string
          step?: string | null
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          creative_id?: string
          emotional_analysis_result?: Json | null
          error_message?: string | null
          execution_type?: string
          eye_tracking_result?: Json | null
          failed_at?: string | null
          id?: string
          retry_count?: number | null
          started_at?: string
          status?: string
          step?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "analysis_executions_creative_id_fkey"
            columns: ["creative_id"]
            isOneToOne: false
            referencedRelation: "creatives"
            referencedColumns: ["id"]
          },
        ]
      }
      analysis_presets: {
        Row: {
          created_at: string | null
          created_by: string | null
          description: string | null
          gemini_model: string | null
          id: string
          is_active: boolean | null
          is_default: boolean | null
          name: string
          system_prompt: string
          type: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          gemini_model?: string | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          name: string
          system_prompt: string
          type: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          gemini_model?: string | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          name?: string
          system_prompt?: string
          type?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      assets: {
        Row: {
          ai_summary: string | null
          brand_elements: string[] | null
          channel: string | null
          content_type: string | null
          context: string | null
          created_at: string | null
          detected_atoms: string[] | null
          detected_elements: Json | null
          duration: number | null
          file_type: string
          file_url: string
          format: string | null
          id: string
          ratio: string | null
          tags: string[] | null
          thumbnail_url: string | null
          title: string
          updated_at: string | null
          uploaded_by: string | null
          visual_style: string | null
        }
        ComputedFields: never
        Insert: {
          ai_summary?: string | null
          brand_elements?: string[] | null
          channel?: string | null
          content_type?: string | null
          context?: string | null
          created_at?: string | null
          detected_atoms?: string[] | null
          detected_elements?: Json | null
          duration?: number | null
          file_type: string
          file_url: string
          format?: string | null
          id?: string
          ratio?: string | null
          tags?: string[] | null
          thumbnail_url?: string | null
          title: string
          updated_at?: string | null
          uploaded_by?: string | null
          visual_style?: string | null
        }
        Update: {
          ai_summary?: string | null
          brand_elements?: string[] | null
          channel?: string | null
          content_type?: string | null
          context?: string | null
          created_at?: string | null
          detected_atoms?: string[] | null
          detected_elements?: Json | null
          duration?: number | null
          file_type?: string
          file_url?: string
          format?: string | null
          id?: string
          ratio?: string | null
          tags?: string[] | null
          thumbnail_url?: string | null
          title?: string
          updated_at?: string | null
          uploaded_by?: string | null
          visual_style?: string | null
        }
        Relationships: []
      }
      atom_edits: {
        Row: {
          atom_id: string
          constraints: Json | null
          created_at: string | null
          created_by: string | null
          creative_id: string
          edited_image_url: string | null
          id: string
          quality_report: Json | null
          updated_at: string | null
          user_prompt: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          atom_id: string
          constraints?: Json | null
          created_at?: string | null
          created_by?: string | null
          creative_id: string
          edited_image_url?: string | null
          id?: string
          quality_report?: Json | null
          updated_at?: string | null
          user_prompt: string
          version_id: string
        }
        Update: {
          atom_id?: string
          constraints?: Json | null
          created_at?: string | null
          created_by?: string | null
          creative_id?: string
          edited_image_url?: string | null
          id?: string
          quality_report?: Json | null
          updated_at?: string | null
          user_prompt?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "atom_edits_creative_id_fkey"
            columns: ["creative_id"]
            isOneToOne: false
            referencedRelation: "creatives"
            referencedColumns: ["id"]
          },
        ]
      }
      atoms: {
        Row: {
          created_at: string | null
          description: string | null
          examples: string[] | null
          id: string
          name: string
          tags: string[] | null
          type: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          examples?: string[] | null
          id?: string
          name: string
          tags?: string[] | null
          type: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          examples?: string[] | null
          id?: string
          name?: string
          tags?: string[] | null
          type?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      campaign_objectives: {
        Row: {
          created_at: string
          creative_id: string
          id: string
          objective: string
          weight_adjustments: Json | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creative_id: string
          id?: string
          objective: string
          weight_adjustments?: Json | null
        }
        Update: {
          created_at?: string
          creative_id?: string
          id?: string
          objective?: string
          weight_adjustments?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_objectives_creative_id_fkey"
            columns: ["creative_id"]
            isOneToOne: false
            referencedRelation: "creatives"
            referencedColumns: ["id"]
          },
        ]
      }
      creative_adjusted_scores: {
        Row: {
          adjusted_score: number
          adjustment_factor: number | null
          base_score_id: string | null
          created_at: string
          creative_id: string
          explanation: string | null
          id: string
          polarization_boost: number | null
          smash_rate: number | null
          target_id: string | null
          target_vector_impact: Json | null
          top_contributors: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adjusted_score: number
          adjustment_factor?: number | null
          base_score_id?: string | null
          created_at?: string
          creative_id: string
          explanation?: string | null
          id?: string
          polarization_boost?: number | null
          smash_rate?: number | null
          target_id?: string | null
          target_vector_impact?: Json | null
          top_contributors?: Json | null
          updated_at?: string
        }
        Update: {
          adjusted_score?: number
          adjustment_factor?: number | null
          base_score_id?: string | null
          created_at?: string
          creative_id?: string
          explanation?: string | null
          id?: string
          polarization_boost?: number | null
          smash_rate?: number | null
          target_id?: string | null
          target_vector_impact?: Json | null
          top_contributors?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "creative_adjusted_scores_base_score_id_fkey"
            columns: ["base_score_id"]
            isOneToOne: false
            referencedRelation: "creative_base_scores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creative_adjusted_scores_creative_id_fkey"
            columns: ["creative_id"]
            isOneToOne: false
            referencedRelation: "creatives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creative_adjusted_scores_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "targets"
            referencedColumns: ["id"]
          },
        ]
      }
      creative_atom_labels: {
        Row: {
          atom_type: string
          corrected_by: string | null
          created_at: string | null
          creative_id: string
          id: string
          label: string
          updated_at: string | null
          zone_id: string
        }
        ComputedFields: never
        Insert: {
          atom_type: string
          corrected_by?: string | null
          created_at?: string | null
          creative_id: string
          id?: string
          label: string
          updated_at?: string | null
          zone_id: string
        }
        Update: {
          atom_type?: string
          corrected_by?: string | null
          created_at?: string | null
          creative_id?: string
          id?: string
          label?: string
          updated_at?: string | null
          zone_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creative_atom_labels_creative_id_fkey"
            columns: ["creative_id"]
            isOneToOne: false
            referencedRelation: "creatives"
            referencedColumns: ["id"]
          },
        ]
      }
      creative_base_scores: {
        Row: {
          base_score: number
          created_at: string
          creative_id: string
          id: string
          score_breakdown: NonNullable<Json>
          scoring_version: string
          updated_at: string
          video_analysis_id: string | null
        }
        ComputedFields: never
        Insert: {
          base_score: number
          created_at?: string
          creative_id: string
          id?: string
          score_breakdown?: NonNullable<Json>
          scoring_version?: string
          updated_at?: string
          video_analysis_id?: string | null
        }
        Update: {
          base_score?: number
          created_at?: string
          creative_id?: string
          id?: string
          score_breakdown?: NonNullable<Json>
          scoring_version?: string
          updated_at?: string
          video_analysis_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "creative_base_scores_creative_id_fkey"
            columns: ["creative_id"]
            isOneToOne: false
            referencedRelation: "creatives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creative_base_scores_video_analysis_id_fkey"
            columns: ["video_analysis_id"]
            isOneToOne: false
            referencedRelation: "video_analysis"
            referencedColumns: ["id"]
          },
        ]
      }
      creative_performance: {
        Row: {
          conversions: number | null
          creative_id: string
          ctr: number | null
          id: string
          platform: string | null
          recorded_at: string
          vtr: number | null
        }
        ComputedFields: never
        Insert: {
          conversions?: number | null
          creative_id: string
          ctr?: number | null
          id?: string
          platform?: string | null
          recorded_at?: string
          vtr?: number | null
        }
        Update: {
          conversions?: number | null
          creative_id?: string
          ctr?: number | null
          id?: string
          platform?: string | null
          recorded_at?: string
          vtr?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "creative_performance_creative_id_fkey"
            columns: ["creative_id"]
            isOneToOne: false
            referencedRelation: "creatives"
            referencedColumns: ["id"]
          },
        ]
      }
      creative_scores: {
        Row: {
          analysis: Json | null
          asset_id: string
          attention_score: number | null
          best_practices_score: number | null
          conversion_score: number | null
          created_at: string | null
          engagement_score: number | null
          id: string
          overall_score: number | null
          predicted_performance: string | null
          recommendations: string[] | null
          strengths: string[] | null
          target_fit_score: number | null
          target_id: string
          updated_at: string | null
          weaknesses: string[] | null
        }
        ComputedFields: never
        Insert: {
          analysis?: Json | null
          asset_id: string
          attention_score?: number | null
          best_practices_score?: number | null
          conversion_score?: number | null
          created_at?: string | null
          engagement_score?: number | null
          id?: string
          overall_score?: number | null
          predicted_performance?: string | null
          recommendations?: string[] | null
          strengths?: string[] | null
          target_fit_score?: number | null
          target_id: string
          updated_at?: string | null
          weaknesses?: string[] | null
        }
        Update: {
          analysis?: Json | null
          asset_id?: string
          attention_score?: number | null
          best_practices_score?: number | null
          conversion_score?: number | null
          created_at?: string | null
          engagement_score?: number | null
          id?: string
          overall_score?: number | null
          predicted_performance?: string | null
          recommendations?: string[] | null
          strengths?: string[] | null
          target_fit_score?: number | null
          target_id?: string
          updated_at?: string | null
          weaknesses?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "creative_scores_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creative_scores_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "targets"
            referencedColumns: ["id"]
          },
        ]
      }
      creatives: {
        Row: {
          ai_analysis: Json | null
          analytical_summary: string | null
          analyzed_at: string | null
          analyzing_status: string | null
          campaign_objective: string | null
          created_at: string
          file_type: string
          file_url: string
          folder_id: string | null
          id: string
          overall_score: number | null
          platform_analyses: Json | null
          recommendations: string[] | null
          score_breakdown: Json | null
          strategic_interpretation: string | null
          suggested_platforms: string[] | null
          suggested_targets: Json | null
          tags: string[] | null
          title: string
          updated_at: string
          uploaded_by: string | null
          verdict: string | null
        }
        ComputedFields: never
        Insert: {
          ai_analysis?: Json | null
          analytical_summary?: string | null
          analyzed_at?: string | null
          analyzing_status?: string | null
          campaign_objective?: string | null
          created_at?: string
          file_type: string
          file_url: string
          folder_id?: string | null
          id?: string
          overall_score?: number | null
          platform_analyses?: Json | null
          recommendations?: string[] | null
          score_breakdown?: Json | null
          strategic_interpretation?: string | null
          suggested_platforms?: string[] | null
          suggested_targets?: Json | null
          tags?: string[] | null
          title: string
          updated_at?: string
          uploaded_by?: string | null
          verdict?: string | null
        }
        Update: {
          ai_analysis?: Json | null
          analytical_summary?: string | null
          analyzed_at?: string | null
          analyzing_status?: string | null
          campaign_objective?: string | null
          created_at?: string
          file_type?: string
          file_url?: string
          folder_id?: string | null
          id?: string
          overall_score?: number | null
          platform_analyses?: Json | null
          recommendations?: string[] | null
          score_breakdown?: Json | null
          strategic_interpretation?: string | null
          suggested_platforms?: string[] | null
          suggested_targets?: Json | null
          tags?: string[] | null
          title?: string
          updated_at?: string
          uploaded_by?: string | null
          verdict?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "creatives_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "folders"
            referencedColumns: ["id"]
          },
        ]
      }
      fit_scores: {
        Row: {
          asset_id: string
          created_at: string | null
          id: string
          rationale: string | null
          score: number | null
          target_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          created_at?: string | null
          id?: string
          rationale?: string | null
          score?: number | null
          target_id: string
          updated_at?: string | null
        }
        Update: {
          asset_id?: string
          created_at?: string | null
          id?: string
          rationale?: string | null
          score?: number | null
          target_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fit_scores_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fit_scores_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "targets"
            referencedColumns: ["id"]
          },
        ]
      }
      folders: {
        Row: {
          campaign: string | null
          client: string | null
          color: string | null
          created_at: string
          created_by: string | null
          id: string
          name: string
          platforms: string[] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          campaign?: string | null
          client?: string | null
          color?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          platforms?: string[] | null
          updated_at?: string
        }
        Update: {
          campaign?: string | null
          client?: string | null
          color?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          platforms?: string[] | null
          updated_at?: string
        }
        Relationships: []
      }
      fonts: {
        Row: {
          created_at: string
          file_url: string
          font_family: string
          id: string
          name: string
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_url: string
          font_family: string
          id?: string
          name: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          file_url?: string
          font_family?: string
          id?: string
          name?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      headlines: {
        Row: {
          color: string | null
          created_at: string
          font_id: string | null
          font_size: number | null
          font_weight: string | null
          id: string
          text: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          font_id?: string | null
          font_size?: number | null
          font_weight?: string | null
          id?: string
          text: string
          updated_at?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          font_id?: string | null
          font_size?: number | null
          font_weight?: string | null
          id?: string
          text?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "headlines_font_id_fkey"
            columns: ["font_id"]
            isOneToOne: false
            referencedRelation: "fonts"
            referencedColumns: ["id"]
          },
        ]
      }
      mapping_cxc: {
        Row: {
          connection: string | null
          content: string | null
          context: string | null
          created_at: string | null
          id: string
          notes: string | null
          priority: number | null
          recommended_atoms: string[] | null
          target_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          connection?: string | null
          content?: string | null
          context?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          priority?: number | null
          recommended_atoms?: string[] | null
          target_id: string
          updated_at?: string | null
        }
        Update: {
          connection?: string | null
          content?: string | null
          context?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          priority?: number | null
          recommended_atoms?: string[] | null
          target_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mapping_cxc_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "targets"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_checklist_presets: {
        Row: {
          created_at: string | null
          created_by: string | null
          criteria: NonNullable<Json>
          description: string | null
          id: string
          is_default: boolean | null
          name: string
          platform: string
          system_prompt: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          criteria?: NonNullable<Json>
          description?: string | null
          id?: string
          is_default?: boolean | null
          name: string
          platform: string
          system_prompt?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          criteria?: NonNullable<Json>
          description?: string | null
          id?: string
          is_default?: boolean | null
          name?: string
          platform?: string
          system_prompt?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          email: string | null
          full_name: string | null
          id: string
          updated_at: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          updated_at?: string | null
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string | null
          username?: string | null
        }
        Relationships: []
      }
      scoring_calibration_logs: {
        Row: {
          calibration_type: string
          created_at: string
          id: string
          metrics: Json | null
          weights_after: Json | null
          weights_before: Json | null
        }
        ComputedFields: never
        Insert: {
          calibration_type: string
          created_at?: string
          id?: string
          metrics?: Json | null
          weights_after?: Json | null
          weights_before?: Json | null
        }
        Update: {
          calibration_type?: string
          created_at?: string
          id?: string
          metrics?: Json | null
          weights_after?: Json | null
          weights_before?: Json | null
        }
        Relationships: []
      }
      scoring_preset_logs: {
        Row: {
          changed_by: string | null
          changes: NonNullable<Json>
          created_at: string
          id: string
          preset_id: string | null
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          changes?: NonNullable<Json>
          created_at?: string
          id?: string
          preset_id?: string | null
        }
        Update: {
          changed_by?: string | null
          changes?: NonNullable<Json>
          created_at?: string
          id?: string
          preset_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scoring_preset_logs_preset_id_fkey"
            columns: ["preset_id"]
            isOneToOne: false
            referencedRelation: "scoring_presets"
            referencedColumns: ["id"]
          },
        ]
      }
      scoring_presets: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          gemini_model: string | null
          id: string
          is_default: boolean | null
          name: string
          parameters: NonNullable<Json>
          updated_at: string
          version: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          gemini_model?: string | null
          id?: string
          is_default?: boolean | null
          name: string
          parameters?: NonNullable<Json>
          updated_at?: string
          version?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          gemini_model?: string | null
          id?: string
          is_default?: boolean | null
          name?: string
          parameters?: NonNullable<Json>
          updated_at?: string
          version?: string | null
        }
        Relationships: []
      }
      smash_feedbacks: {
        Row: {
          confidence: number | null
          created_at: string
          creative_id: string
          id: string
          smash: boolean
          target_id: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at?: string
          creative_id: string
          id?: string
          smash: boolean
          target_id: string
        }
        Update: {
          confidence?: number | null
          created_at?: string
          creative_id?: string
          id?: string
          smash?: boolean
          target_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "smash_feedbacks_creative_id_fkey"
            columns: ["creative_id"]
            isOneToOne: false
            referencedRelation: "creatives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "smash_feedbacks_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "targets"
            referencedColumns: ["id"]
          },
        ]
      }
      target_creative_matches: {
        Row: {
          affinity_score: number | null
          analysis: Json | null
          created_at: string | null
          creative_id: string
          emotional_match: number | null
          id: string
          resonance_score: number | null
          target_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          affinity_score?: number | null
          analysis?: Json | null
          created_at?: string | null
          creative_id: string
          emotional_match?: number | null
          id?: string
          resonance_score?: number | null
          target_id: string
          updated_at?: string | null
        }
        Update: {
          affinity_score?: number | null
          analysis?: Json | null
          created_at?: string | null
          creative_id?: string
          emotional_match?: number | null
          id?: string
          resonance_score?: number | null
          target_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "target_creative_matches_creative_id_fkey"
            columns: ["creative_id"]
            isOneToOne: false
            referencedRelation: "creatives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "target_creative_matches_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "targets"
            referencedColumns: ["id"]
          },
        ]
      }
      target_uploads: {
        Row: {
          analyzed_at: string | null
          created_at: string | null
          file_name: string
          file_type: string
          file_url: string
          id: string
          parsed_data: Json | null
          target_id: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          analyzed_at?: string | null
          created_at?: string | null
          file_name: string
          file_type: string
          file_url: string
          id?: string
          parsed_data?: Json | null
          target_id: string
          uploaded_by?: string | null
        }
        Update: {
          analyzed_at?: string | null
          created_at?: string | null
          file_name?: string
          file_type?: string
          file_url?: string
          id?: string
          parsed_data?: Json | null
          target_id?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "target_uploads_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "targets"
            referencedColumns: ["id"]
          },
        ]
      }
      target_vector_profiles: {
        Row: {
          brand_weights: Json | null
          clarity_weights: Json | null
          cluster_type: string | null
          created_at: string
          emotional_weights: Json | null
          id: string
          keywords: string[]
          target_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_weights?: Json | null
          clarity_weights?: Json | null
          cluster_type?: string | null
          created_at?: string
          emotional_weights?: Json | null
          id?: string
          keywords: string[]
          target_id: string
          updated_at?: string
        }
        Update: {
          brand_weights?: Json | null
          clarity_weights?: Json | null
          cluster_type?: string | null
          created_at?: string
          emotional_weights?: Json | null
          id?: string
          keywords?: string[]
          target_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "target_vector_profiles_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: true
            referencedRelation: "targets"
            referencedColumns: ["id"]
          },
        ]
      }
      targets: {
        Row: {
          accessibility_needs: Json | null
          affinity_index: number | null
          age_range: string | null
          ai_summary: string | null
          archetypes: Json | null
          campaign: string | null
          converged_data: Json | null
          created_at: string | null
          demographics: Json | null
          description: string | null
          emotional_profile: Json | null
          id: string
          kpis: Json | null
          matching_score: number | null
          media_consumption: Json | null
          media_coverage: number | null
          motivations: string[] | null
          name: string
          pain_points: string[] | null
          product: string | null
          psychographics: Json | null
          psychological_drivers: string[] | null
          status: string | null
          updated_at: string | null
          uploaded_files: Json | null
          visual_preferences: Json | null
        }
        ComputedFields: never
        Insert: {
          accessibility_needs?: Json | null
          affinity_index?: number | null
          age_range?: string | null
          ai_summary?: string | null
          archetypes?: Json | null
          campaign?: string | null
          converged_data?: Json | null
          created_at?: string | null
          demographics?: Json | null
          description?: string | null
          emotional_profile?: Json | null
          id?: string
          kpis?: Json | null
          matching_score?: number | null
          media_consumption?: Json | null
          media_coverage?: number | null
          motivations?: string[] | null
          name: string
          pain_points?: string[] | null
          product?: string | null
          psychographics?: Json | null
          psychological_drivers?: string[] | null
          status?: string | null
          updated_at?: string | null
          uploaded_files?: Json | null
          visual_preferences?: Json | null
        }
        Update: {
          accessibility_needs?: Json | null
          affinity_index?: number | null
          age_range?: string | null
          ai_summary?: string | null
          archetypes?: Json | null
          campaign?: string | null
          converged_data?: Json | null
          created_at?: string | null
          demographics?: Json | null
          description?: string | null
          emotional_profile?: Json | null
          id?: string
          kpis?: Json | null
          matching_score?: number | null
          media_consumption?: Json | null
          media_coverage?: number | null
          motivations?: string[] | null
          name?: string
          pain_points?: string[] | null
          product?: string | null
          psychographics?: Json | null
          psychological_drivers?: string[] | null
          status?: string | null
          updated_at?: string | null
          uploaded_files?: Json | null
          visual_preferences?: Json | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      video_analysis: {
        Row: {
          audio_energy_peaks: Json | null
          audio_sentiment: Json | null
          audio_transcript: string | null
          brand_object_dwell: number | null
          clutter_penalty: number | null
          created_at: string | null
          creative_id: string
          dominant_emotions: Json | null
          duration_seconds: number
          emotion_product_alignment: number | null
          eye_tracking_metrics: Json | null
          fps_analyzed: number | null
          frame_analysis_summary: Json | null
          hook_0_2s_visibility: number | null
          hook_points: Json | null
          id: string
          logo_dwell: number | null
          logo_visibility_timeline: Json | null
          narrative_clarity: number | null
          rhythm_platform_fit: Json | null
          safezone_alignment: Json | null
          story_arc: Json | null
          subtitle_readability: number | null
          text_legibility_avg: number | null
          tonal_coherence: number | null
          total_frames: number
          updated_at: string | null
          verbal_density_score: number | null
          visual_audio_sync: number | null
          visual_clutter_avg: number | null
          words_per_second: number | null
        }
        ComputedFields: never
        Insert: {
          audio_energy_peaks?: Json | null
          audio_sentiment?: Json | null
          audio_transcript?: string | null
          brand_object_dwell?: number | null
          clutter_penalty?: number | null
          created_at?: string | null
          creative_id: string
          dominant_emotions?: Json | null
          duration_seconds: number
          emotion_product_alignment?: number | null
          eye_tracking_metrics?: Json | null
          fps_analyzed?: number | null
          frame_analysis_summary?: Json | null
          hook_0_2s_visibility?: number | null
          hook_points?: Json | null
          id?: string
          logo_dwell?: number | null
          logo_visibility_timeline?: Json | null
          narrative_clarity?: number | null
          rhythm_platform_fit?: Json | null
          safezone_alignment?: Json | null
          story_arc?: Json | null
          subtitle_readability?: number | null
          text_legibility_avg?: number | null
          tonal_coherence?: number | null
          total_frames: number
          updated_at?: string | null
          verbal_density_score?: number | null
          visual_audio_sync?: number | null
          visual_clutter_avg?: number | null
          words_per_second?: number | null
        }
        Update: {
          audio_energy_peaks?: Json | null
          audio_sentiment?: Json | null
          audio_transcript?: string | null
          brand_object_dwell?: number | null
          clutter_penalty?: number | null
          created_at?: string | null
          creative_id?: string
          dominant_emotions?: Json | null
          duration_seconds?: number
          emotion_product_alignment?: number | null
          eye_tracking_metrics?: Json | null
          fps_analyzed?: number | null
          frame_analysis_summary?: Json | null
          hook_0_2s_visibility?: number | null
          hook_points?: Json | null
          id?: string
          logo_dwell?: number | null
          logo_visibility_timeline?: Json | null
          narrative_clarity?: number | null
          rhythm_platform_fit?: Json | null
          safezone_alignment?: Json | null
          story_arc?: Json | null
          subtitle_readability?: number | null
          text_legibility_avg?: number | null
          tonal_coherence?: number | null
          total_frames?: number
          updated_at?: string | null
          verbal_density_score?: number | null
          visual_audio_sync?: number | null
          visual_clutter_avg?: number | null
          words_per_second?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "video_analysis_creative_id_fkey"
            columns: ["creative_id"]
            isOneToOne: false
            referencedRelation: "creatives"
            referencedColumns: ["id"]
          },
        ]
      }
      video_frames: {
        Row: {
          avg_salience: number | null
          color_variance: number | null
          created_at: string | null
          detected_objects: Json | null
          dominant_colors: Json | null
          faces: Json | null
          frame_index: number
          heatmap: Json | null
          id: string
          max_salience: number | null
          object_density: number | null
          ocr_text: string | null
          text_boxes: Json | null
          timestamp: number
          video_analysis_id: string
        }
        ComputedFields: never
        Insert: {
          avg_salience?: number | null
          color_variance?: number | null
          created_at?: string | null
          detected_objects?: Json | null
          dominant_colors?: Json | null
          faces?: Json | null
          frame_index: number
          heatmap?: Json | null
          id?: string
          max_salience?: number | null
          object_density?: number | null
          ocr_text?: string | null
          text_boxes?: Json | null
          timestamp: number
          video_analysis_id: string
        }
        Update: {
          avg_salience?: number | null
          color_variance?: number | null
          created_at?: string | null
          detected_objects?: Json | null
          dominant_colors?: Json | null
          faces?: Json | null
          frame_index?: number
          heatmap?: Json | null
          id?: string
          max_salience?: number | null
          object_density?: number | null
          ocr_text?: string | null
          text_boxes?: Json | null
          timestamp?: number
          video_analysis_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_frames_video_analysis_id_fkey"
            columns: ["video_analysis_id"]
            isOneToOne: false
            referencedRelation: "video_analysis"
            referencedColumns: ["id"]
          },
        ]
      }
      visual_similarity: {
        Row: {
          cosine_similarity: number
          creative_id_1: string
          creative_id_2: string
          detected_at: string
          fatigue_penalty: number | null
          id: string
        }
        ComputedFields: never
        Insert: {
          cosine_similarity: number
          creative_id_1: string
          creative_id_2: string
          detected_at?: string
          fatigue_penalty?: number | null
          id?: string
        }
        Update: {
          cosine_similarity?: number
          creative_id_1?: string
          creative_id_2?: string
          detected_at?: string
          fatigue_penalty?: number | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "visual_similarity_creative_id_1_fkey"
            columns: ["creative_id_1"]
            isOneToOne: false
            referencedRelation: "creatives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visual_similarity_creative_id_2_fkey"
            columns: ["creative_id_2"]
            isOneToOne: false
            referencedRelation: "creatives"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      calculate_video_metrics: { Args: { analysis_id: string }; Returns: Json }
      cleanup_old_analysis_executions: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
