import boto3, os, time
from botocore.exceptions import ClientError

def parse_list(env_key):
    val = os.environ.get(env_key, "")
    return [v.strip() for v in val.split(",") if v.strip()]

def update_dns_records():
    api_gw_endpoint = os.environ.get("API_GW_ENDPOINT")
    if api_gw_endpoint:
        if api_gw_endpoint.startswith("https://"):
            api_gw_endpoint = api_gw_endpoint[len("https://"):]
        r53 = boto3.client(
            "route53",
            aws_access_key_id=None,
            aws_secret_access_key=None,
            aws_session_token=None,
        )
        # Assume role for cross-account Route53 access
        sts = boto3.client("sts")
        assumed = sts.assume_role(
            RoleArn="arn:aws:iam::346729968912:role/route53-crossaccount-role",
            RoleSessionName="route53-session"
        )
        credentials = assumed["Credentials"]
        r53 = boto3.client(
            "route53",
            aws_access_key_id=credentials["AccessKeyId"],
            aws_secret_access_key=credentials["SecretAccessKey"],
            aws_session_token=credentials["SessionToken"],
        )

        for record_name in parse_list("R53_RECORDS"):
            hosted_zone_id = os.environ.get("R53_ZONE_ID")
            if hosted_zone_id and record_name:
                print(f"Updating Route53 record {record_name} in zone {hosted_zone_id} to CNAME {api_gw_endpoint}")
                r53.change_resource_record_sets(
                    HostedZoneId=hosted_zone_id,
                    ChangeBatch={
                        "Changes": [
                            {
                                "Action": "UPSERT",
                                "ResourceRecordSet": {
                                    "Name": record_name,
                                    "Type": "CNAME",
                                    "TTL": 60,
                                    "ResourceRecords": [{"Value": api_gw_endpoint}],
                                },
                            }
                        ]
                    },
                )


# def shutdown_vpn_endpoints(ec2, vpn_ids):
#     for vpn_id in vpn_ids:
#         try:
#             # List associations
#             associations = ec2.describe_client_vpn_target_networks(ClientVpnEndpointId=vpn_id)
#             for assoc in associations.get("ClientVpnTargetNetworks", []):
#                 assoc_id = assoc["AssociationId"]
#                 print(f"Disassociating subnet {assoc['TargetNetworkId']} from VPN {vpn_id}")
#                 ec2.disassociate_client_vpn_target_network(
#                     ClientVpnEndpointId=vpn_id,
#                     AssociationId=assoc_id
#                 )

#             # Wait for disassociation
#             while True:
#                 assoc_check = ec2.describe_client_vpn_target_networks(ClientVpnEndpointId=vpn_id)
#                 if not assoc_check["ClientVpnTargetNetworks"]:
#                     break
#                 print(f"Waiting for associations to be removed for {vpn_id}...")
#                 time.sleep(5)

#             # Delete the VPN endpoint
#             print(f"Deleting VPN endpoint: {vpn_id}")
#             ec2.delete_client_vpn_endpoint(ClientVpnEndpointId=vpn_id)

#         except Exception as e:
#             print(f"Failed to delete VPN {vpn_id}: {e}")

def lambda_handler(event, context):
    # # ECS
    # if os.environ.get("SHUTDOWN_ECS") == "true":
    #     ecs = boto3.client("ecs")
    #     for service in parse_list("ECS_SERVICES"):
    #         cluster = os.environ.get("ECS_CLUSTER", "default")
    #         print(f"Scaling down ECS service: {cluster}/{service}")
    #         ecs.update_service(cluster=cluster, service=service, desiredCount=0)

    # # RDS
    # if os.environ.get("SHUTDOWN_RDS") == "true":
    #     rds = boto3.client("rds")
    #     for db_id in parse_list("RDS_INSTANCES"):
    #         try:
    #             print(f"Stopping RDS instance: {db_id}")
    #             rds.stop_db_instance(DBInstanceIdentifier=db_id)
    #         except ClientError as e:
    #             if e.response['Error']['Code'] == "InvalidDBInstanceState":
    #                 print(f"RDS instance {db_id} is already stopped or cannot be stopped now.")
    #             else:
    #                 raise
    # # EC2
    # if os.environ.get("SHUTDOWN_EC2") == "true":
    #     ec2 = boto3.client("ec2")
    #     instances = parse_list("EC2_INSTANCES")
    #     if instances:
    #         print(f"Terminating EC2 instances: {instances}")
    #         ec2.terminate_instances(InstanceIds=instances)

    # # NAT Gateway
    # if os.environ.get("SHUTDOWN_NAT") == "true":
    #     ec2 = boto3.client("ec2")
    #     for nat in parse_list("NAT_GATEWAY_IDS"):
    #         print(f"Deleting NAT Gateway: {nat}")
    #         ec2.delete_nat_gateway(NatGatewayId=nat)

    # # VPN
    # if os.environ.get("SHUTDOWN_VPN") == "true":
    #     ec2 = boto3.client("ec2")
    #     vpn_ids = parse_list("VPN_ENDPOINT_IDS")
    #     shutdown_vpn_endpoints(ec2, vpn_ids)

    # # ALB
    # if os.environ.get("SHUTDOWN_ALB") == "true":
    #     elb = boto3.client("elbv2")
    #     for alb in parse_list("ALB_ARNs"):
    #         print(f"Deleting ALB: {alb}")
    #         elb.delete_load_balancer(LoadBalancerArn=alb)

    # # EIP
    # if os.environ.get("SHUTDOWN_EIPS") == "true":
    #     ec2 = boto3.client("ec2")
    #     waiter = ec2.get_waiter('instance_terminated')
    #     for instance_id in parse_list("EC2_INSTANCES"):
    #         print(f"Waiting for EC2 instance {instance_id} to terminate before releasing EIP.")
    #         waiter.wait(InstanceIds=[instance_id])


    #     print(f"Waiting for NAT Gateway to be deleted: {nat}")
    #     while True:
    #         response = ec2.describe_nat_gateways(NatGatewayIds=[nat])
    #         state = response['NatGateways'][0]['State']
    #         if state == 'deleted':
    #             print(f"NAT Gateway {nat} has been deleted.")
    #             break
    #         elif state == 'failed':
    #             raise Exception(f"Failed to delete NAT Gateway {nat}.")
    #         else:
    #             print(f"NAT Gateway {nat} is in state: {state}. Waiting...")
    #             time.sleep(10)

    #     for eip in parse_list("EIP_ALLOCATION_IDS"):
    #         print(f"Releasing Elastic IP: {eip}")
    #         ec2.release_address(AllocationId=eip)


    update_dns_records()
    return {"status": "shutdown completed"}
