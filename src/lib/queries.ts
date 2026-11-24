import type { Tables } from "@/integrations/supabase/types";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const vehiclesQuery = () =>
  queryOptions({
    queryKey: ["vehicles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("vehicles")
        .select("*")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

export const reportsQuery = (limit?: number) =>
  queryOptions({
    queryKey: ["reports", limit ?? "all"],
    queryFn: async () => {
      let q = supabase
        .from("inspection_reports")
        .select("*")
        .order("started_date", { ascending: false });
      if (limit) q = q.limit(limit);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

export const reportQuery = (id: string) =>
  queryOptions({
    queryKey: ["report", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("inspection_reports")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });


export type Vehicle = Tables<"vehicles">;
export type Report = Tables<"inspection_reports">;

export const meQuery = () =>
  queryOptions({
    queryKey: ["me"],
    queryFn: async () => {
      const { data: userData, error } = await supabase.auth.getUser();
      if (error || !userData.user) throw error ?? new Error("Not signed in");
      const user = userData.user;
      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);
      if (rolesError) throw rolesError;
      const meta = user.user_metadata as Record<string, unknown>;
      const fullName = typeof meta["full_name"] === "string" ? meta["full_name"] : "";
      return {
        userId: user.id,
        email: user.email ?? "",
        displayName: fullName,
        isAdmin: roles.some((r) => r.role === "admin"),
      };
    },
  });
