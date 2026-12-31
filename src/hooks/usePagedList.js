import {useEffect,useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {useAuth} from '../context/AuthContext';
import {apiClient,errorMessage} from '../api/client';

// The key includes every server filter; old requests are cancelled by React Query.
export function usePagedList(endpoint,{params={},pageSize=25,sortable=[],enabled=true,staleTime=15000}={}){
  const {user,storeSetup}=useAuth();
  const [search,setSearch]=useState('');
  const [term,setTerm]=useState('');
  const [sort,setSort]=useState(null);
  const [requested,setRequested]=useState({key:'',page:1});
  useEffect(()=>{const timer=setTimeout(()=>setTerm(search.trim()),280);return()=>clearTimeout(timer);},[search]);
  const ordering=sort ? (sort.direction==='desc'?'-':'')+sort.key : undefined;
  const key=JSON.stringify([params,term,ordering,pageSize]);
  const page=requested.key===key?requested.page:1;
  const setPage=next=>setRequested({key,page:Math.max(1,next)});
  const client=useQueryClient();
  const query=useQuery({
    queryKey:['paged-list',endpoint,user?.id,user?.organization,user?.role,user?.accessScope,user?.branchId,storeSetup?.branchId,key,page],
    enabled:enabled&&!!user,
    staleTime,
    refetchOnMount:'always',
    retry:false,
    queryFn:async({signal})=>{
      const {data}=await apiClient.get(endpoint,{params:{...params,page,page_size:pageSize,search:term||undefined,ordering},signal});
      if(!data||!Array.isArray(data.results)||typeof data.count!=='number')throw new Error('Unexpected paginated response. Update the backend and try again.');
      return data;
    }
  });
  const refresh=()=>{setRequested({key,page:1});return client.invalidateQueries({queryKey:['paged-list',endpoint]});};
  const rows=query.data?.results||[];
  const count=query.data?.count||0;
  return {rows,count,facets:query.data?.facets,summary:query.data?.summary,loading:enabled&&(query.isFetching||search.trim()!==term),error:query.error?errorMessage(query.error):'',refresh,
    remote:{page,count,pageSize,search,setSearch,sort,setSort,sortable,setPage}};
}
