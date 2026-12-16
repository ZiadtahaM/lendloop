import {
  ActionBuilder,
  GenericActionCtx,
  GenericDataModel,
  GenericMutationCtx,
  GenericQueryCtx,
  HttpActionBuilder,
  MutationBuilder,
  QueryBuilder,
} from "convex/server";

export type DataModel = GenericDataModel;
export type QueryCtx = GenericQueryCtx<DataModel>;
export type MutationCtx = GenericMutationCtx<DataModel>;
export type ActionCtx = GenericActionCtx<DataModel>;

export const query: QueryBuilder<DataModel, "public">;
export const internalQuery: QueryBuilder<DataModel, "internal">;
export const mutation: MutationBuilder<DataModel, "public">;
export const internalMutation: MutationBuilder<DataModel, "internal">;
export const action: ActionBuilder<DataModel, "public">;
export const internalAction: ActionBuilder<DataModel, "internal">;
export const httpAction: HttpActionBuilder;
